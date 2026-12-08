// Usage: npx tsx --env-file=.env scripts/dup-check.ts <image> <platform> <caption-file> [YYYY-MM-DDTHH:MM:SSZ] [--record]
// Checks an image and caption against everything already posted or scheduled for the persona
// (SEED_PERSONA_ID or GHL_DEFAULT_PERSONA_ID). --record adds them to the registry once you schedule.
import { promises as fs } from "fs";
import { prisma } from "@/lib/prisma";
import { checkCaption, checkImage, describeMatch, recordUse } from "@/services/duplicate-check";

async function main() {
  const [imagePath, platform, captionPath, when] = process.argv.slice(2).filter((a) => !a.startsWith("--"));
  const record = process.argv.includes("--record");
  const personaId = (process.env.SEED_PERSONA_ID ?? process.env.GHL_DEFAULT_PERSONA_ID)!;
  if (!imagePath || !platform || !captionPath) throw new Error("image, platform and caption-file are required");

  const at = when ? new Date(when) : new Date();
  const caption = (await fs.readFile(captionPath, "utf8")).trim();
  const image = await checkImage(personaId, await fs.readFile(imagePath), { platform, at });
  const text = await checkCaption(personaId, caption, { platform, at });
  console.log("image  :", image.verdict, image.matches[0] ? describeMatch("image", image) : "");
  console.log("caption:", text.verdict, text.matches[0] ? describeMatch("caption", text) : "");
  if (record && image.verdict === "ok" && text.verdict === "ok") {
    await recordUse(personaId, { hash: image.hash, source: "scheduled", usedAt: at, caption, platform, label: `scheduled ${platform} ${at.toISOString().slice(0, 10)}` });
    console.log("recorded");
  }
}
main().then(() => prisma.$disconnect()).catch((e) => { console.error("FAILED", e instanceof Error ? e.message : e); process.exit(1); });
