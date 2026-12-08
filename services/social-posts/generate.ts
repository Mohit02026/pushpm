import { prisma } from "@/lib/prisma";
import { getPersona } from "@/services/persona";
import { generateSocialPost, toPersonaContext, type PersonaContext } from "@/services/content-generation";
import { logGenerationJob } from "@/services/analytics/logJob";
import { addCredits, deductCredits } from "@/services/billing";
import { CREDIT_COSTS } from "@/services/billing/plans";
import { generateCaption, isCaptionPlatform, type CaptionRequest } from "@/services/social-captions";
import { loadPostingSettings } from "@/services/posting-settings/load";
import { checkCaption, describeMatch } from "@/services/duplicate-check";
import { MediaNotFoundError } from "./errors";

export type GenerateOptions = { theme?: string; mediaAssetId?: string };
export type RepeatFlag = "similar" | "duplicate" | null;

type Asset = { url: string; title: string | null; altText: string | null; prompt: string | null };

function shouldUseRealCaptions(platform: string) {
  return process.env.CAPTION_PROVIDER === "anthropic" && isCaptionPlatform(platform);
}

// The first paragraph becomes the hook so the existing columns carry the caption unchanged.
export function splitCaption(caption: string) {
  const [hook, ...rest] = caption.trim().split(/\n\s*\n/);
  return { hook: hook.trim(), body: rest.join("\n\n").trim() };
}

async function pickTheme(personaId: string, topics: string[], fallback: string) {
  if (!topics.length) return fallback;
  const made = await prisma.socialPost.count({ where: { personaId } });
  return topics[made % topics.length];
}

async function lookupAsset(personaId: string, mediaAssetId?: string): Promise<Asset | null> {
  if (!mediaAssetId) return null;
  const asset = await prisma.mediaAsset.findFirst({ where: { id: mediaAssetId, personaId } });
  if (!asset) throw new MediaNotFoundError("Image not found");
  return asset;
}

// One regeneration with feedback; a caption still too close afterwards is kept and flagged.
async function draftWithRepeatCheck(personaId: string, request: CaptionRequest) {
  let draft = await generateCaption(request);
  let check = await checkCaption(personaId, draft.caption, { platform: request.platform });
  if (check.verdict !== "ok") {
    const avoid = `Your last draft was rejected: ${describeMatch("caption", check)}. Take a different angle with new wording and a new opening line.`;
    draft = await generateCaption({ ...request, avoid });
    check = await checkCaption(personaId, draft.caption, { platform: request.platform });
  }
  return { draft, flag: (check.verdict === "ok" ? null : check.verdict) as RepeatFlag };
}

async function realContent(
  personaId: string,
  persona: PersonaContext,
  platform: CaptionRequest["platform"],
  theme: string,
  asset: Asset | null
) {
  const settings = await loadPostingSettings(personaId);
  const imageDescription = asset?.altText ?? asset?.title ?? asset?.prompt ?? "No image attached";
  const { draft, flag } = await draftWithRepeatCheck(personaId, { platform, theme, imageDescription, persona, settings });
  return { content: { ...splitCaption(draft.caption), hashtags: draft.hashtags }, flag };
}

async function createContent(
  personaId: string,
  persona: Awaited<ReturnType<typeof getPersona>>,
  platform: string,
  options: GenerateOptions,
  asset: Asset | null
) {
  const context = toPersonaContext(persona);
  if (!shouldUseRealCaptions(platform) || !isCaptionPlatform(platform)) {
    return { content: await generateSocialPost(context, platform), flag: null as RepeatFlag };
  }
  const theme = options.theme ?? (await pickTheme(personaId, context.contentTopics, context.description.slice(0, 300)));
  return realContent(personaId, context, platform, theme, asset);
}

export async function generateSocialPostForPlatform(
  userId: string,
  personaId: string,
  platform: string,
  options: GenerateOptions = {}
) {
  const persona = await getPersona(userId, personaId);
  const asset = await lookupAsset(personaId, options.mediaAssetId);
  await deductCredits(userId, "social");

  let result: Awaited<ReturnType<typeof createContent>>;
  try {
    result = await createContent(personaId, persona, platform, options, asset);
  } catch (err) {
    await addCredits(userId, CREDIT_COSTS.social);
    throw err;
  }

  const post = await prisma.socialPost.create({
    data: { personaId, platform, ...result.content, mediaUrl: asset?.url ?? null },
  });
  await logGenerationJob(personaId, "social", platform);
  return { ...post, repeatFlag: result.flag };
}
