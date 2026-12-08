import sharp from "sharp";
import type { Persona, Prisma } from "@/app/generated/prisma";
import { prisma } from "@/lib/prisma";
import { getPersona } from "@/services/persona";
import { loadPostingSettings } from "@/services/posting-settings/load";
import { addCredits, deductCredits } from "@/services/billing";
import { CREDIT_COSTS } from "@/services/billing/plans";
import { logGenerationJob } from "@/services/analytics/logJob";
import { generateSocialImage, type ImageBrief } from "@/services/social-images";
import { recentConcepts, type Check } from "@/services/duplicate-check";
import { readStoredFileByUrl } from "@/services/storage";
import { dimensionsFor } from "@/services/image-generation";

const GALLERY_CONCEPT_LIMIT = 12;

export type SocialImageInput = { platform: "instagram" | "facebook" | "linkedin"; topic: string };

export type SerializableDuplicate = {
  verdict: Check["verdict"];
  matches: { label: string | null; source: string; platform: string | null; usedAt: string; score: number }[];
};

type Concept = { concept: string; family: string | null };

function conceptOf(brief: unknown): Concept | null {
  if (!brief || typeof brief !== "object") return null;
  const { concept, family } = brief as { concept?: unknown; family?: unknown };
  if (typeof concept !== "string" || !concept) return null;
  return { concept, family: typeof family === "string" ? family : null };
}

async function galleryConcepts(personaId: string) {
  const rows = await prisma.mediaAsset.findMany({
    where: { personaId, source: "ai" },
    orderBy: { createdAt: "desc" },
    take: GALLERY_CONCEPT_LIMIT,
    select: { brief: true },
  });
  return rows.flatMap((row) => conceptOf(row.brief) ?? []);
}

async function conceptMemory(personaId: string) {
  const [registry, gallery] = await Promise.all([recentConcepts(personaId), galleryConcepts(personaId)]);
  const seen = new Set<string>();
  return [...registry, ...gallery].filter((item) => {
    const key = item.concept.trim().toLowerCase();
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

async function imageSize(url: string, brief: ImageBrief) {
  const data = await readStoredFileByUrl(url);
  const meta = data ? await sharp(data).metadata().catch(() => null) : null;
  if (meta?.width && meta.height) return { width: meta.width, height: meta.height };
  return dimensionsFor(brief.aspect, "2K");
}

function serializeDuplicate(check: Check | null): SerializableDuplicate | null {
  if (!check) return null;
  return {
    verdict: check.verdict,
    matches: check.matches.map((m) => ({ ...m, usedAt: m.usedAt.toISOString() })),
  };
}

async function renderAndSave(persona: Persona, input: SocialImageInput) {
  const personaId = persona.id;
  const [recent, settings] = await Promise.all([conceptMemory(personaId), loadPostingSettings(personaId)]);
  const { url, brief, duplicate } = await generateSocialImage(
    personaId,
    { platform: input.platform, text: input.topic },
    { persona, settings, recent }
  );
  const { width, height } = await imageSize(url, brief);
  const asset = await prisma.mediaAsset.create({
    data: {
      personaId,
      url,
      source: "ai",
      prompt: brief.prompt,
      width,
      height,
      title: brief.title,
      altText: brief.alt_text,
      keywords: brief.keywords,
      family: brief.family,
      brief: JSON.parse(JSON.stringify(brief)) as Prisma.InputJsonValue,
    },
  });
  return { asset, brief, duplicate: serializeDuplicate(duplicate) };
}

export async function generateSocialImageAsset(userId: string, personaId: string, input: SocialImageInput) {
  const persona = await getPersona(userId, personaId);
  await deductCredits(userId, "media");
  try {
    const result = await renderAndSave(persona, input);
    await logGenerationJob(personaId, "media");
    return result;
  } catch (err) {
    await addCredits(userId, CREDIT_COSTS.media);
    throw err;
  }
}
