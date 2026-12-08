// Ops: fills the duplicate registry for GHL_DEFAULT_PERSONA_ID with OptiOpto's posted history and the
// posts scheduled so far. Safe to re-run: entries are keyed by label.
import { promises as fs } from "fs";
import { prisma } from "@/lib/prisma";
import { fingerprintImage } from "@/services/duplicate-check/fingerprint";
import { recordUse, type UseRecord } from "@/services/duplicate-check";

const SCRATCH = "C:/Users/kadia/AppData/Local/Temp/claude/86bcd2ebe3188691/221c2781-0b28-4829-a69d-4c353d8fb097/scratchpad/";
const GEN = "storage/generated/test-social/";
const readJson = async (p: string) => JSON.parse(await fs.readFile(p, "utf8"));

function captionOf(md: string, n: number, platform: string) {
  const section = md.split(/^## /m).find((s) => s.startsWith(`${n}. `)) ?? "";
  const parts = section.split(/^\*\*(instagram|facebook)\*\*$/m);
  return (parts[parts.indexOf(platform) + 1] ?? "").trim();
}

async function main() {
  const personaId = (process.env.SEED_PERSONA_ID ?? process.env.GHL_DEFAULT_PERSONA_ID)!;
  const existing = new Set((await prisma.imageFingerprint.findMany({ where: { personaId }, select: { label: true } })).map((r) => r.label));
  let added = 0;
  const add = async (label: string, file: string, rest: Omit<UseRecord, "hash" | "label">) => {
    if (existing.has(label)) return;
    await recordUse(personaId, { ...rest, label, hash: await fingerprintImage(await fs.readFile(file)) });
    added++;
  };

  const history = await readJson(`storage/test-social/optiopto-history.json`).catch(() => ({ ig: [] }));
  for (const f of (await fs.readdir(`${SCRATCH}optiopto-refs`)).sort()) {
    const [name, date] = f.replace(".jpg", "").split("_");
    const index = Number(name.replace("ig", "")) - 1;
    await add(`posted instagram ${name} ${date}`, `${SCRATCH}optiopto-refs/${f}`, {
      source: "history", platform: "instagram", usedAt: new Date(date), caption: history.ig?.[index]?.caption,
    });
  }
  for (const f of (await fs.readdir(`${SCRATCH}blog-refs`)).filter((x) => x.startsWith("hero"))) {
    await add(`blog ${f}`, `${SCRATCH}blog-refs/${f}`, { source: "history", platform: "facebook", usedAt: new Date("2026-07-01") });
  }

  const md = await fs.readFile("OPTIOPTO-CAPTIONS.md", "utf8");
  const b1 = await readJson(`storage/test-social/briefs.json`), b2 = await readJson(`storage/test-social/briefs-v2.json`), b3 = await readJson(`storage/test-social/briefs-v3.json`);
  const scheduled = [
    { file: "84c7087d-2f08-4761-8e25-5b30cb9102e0", at: "2026-11-27T14:00:00Z", p: "instagram", n: 1, brief: b1.t1 },
    { file: "487d0d17-ebb7-42ac-9b21-171a6eb01a54", at: "2026-11-27T14:30:00Z", p: "facebook", n: 5, brief: b2.t6 },
    { file: "8a86df74-8c81-4934-9937-0ecc25839fec", at: "2026-12-01T14:00:00Z", p: "instagram", n: 4, brief: b1.t6 },
    { file: "eb6685f9-c7b9-42b2-b060-c830dce719b5", at: "2026-12-01T14:30:00Z", p: "facebook", n: 7, brief: b3.t2 },
    { file: "0616f76c-ff7d-4692-9e49-28095b4900b6", at: "2026-12-04T14:00:00Z", p: "instagram", n: 2, brief: { family: "A", concept: "Tortoiseshell eyeglasses beside brass lens rings and a screwdriver on a dark slate workbench", keywords: ["craft", "workbench"] } },
    { file: "a1dcf7d5-a111-4a77-bdb0-ab1f1eea92e1", at: "2026-12-04T14:30:00Z", p: "facebook", n: 6, brief: b2.t3 },
  ];
  for (const s of scheduled) {
    await add(`scheduled ${s.p} ${s.at.slice(0, 10)}`, `${GEN}${s.file}.png`, {
      source: "scheduled", platform: s.p, usedAt: new Date(s.at), caption: captionOf(md, s.n, s.p),
      family: s.brief.family, concept: s.brief.concept, keywords: s.brief.keywords,
    });
  }
  console.log("added", added, "total", await prisma.imageFingerprint.count({ where: { personaId } }));
}
main().then(() => prisma.$disconnect()).catch((e) => { console.error("FAILED", e instanceof Error ? e.message : e); process.exit(1); });
