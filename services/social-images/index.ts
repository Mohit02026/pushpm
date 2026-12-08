import { generateImage } from "@/services/image-generation";
import { checkImage, describeMatch, recentConcepts, type Check } from "@/services/duplicate-check";
import { deleteStoredFileByUrl, readStoredFileByUrl } from "@/services/storage";
import { createImageBrief, type ImageBrief } from "./brief";
import { mysticStyleFor, type ArtContext } from "./style";

const MAX_ATTEMPTS = 2;

export type SocialImage = { url: string; brief: ImageBrief; duplicate: Check | null };

export type SocialImageOptions = ArtContext & { recent?: { concept: string; family: string | null }[] };

// The art director sees recent concepts so it picks something new, and the render is fingerprinted
// against everything already used. A repeat is regenerated once with the reason; if it still
// repeats, the result carries the match so the caller can refuse or ask a person.
export async function generateSocialImage(
  personaId: string,
  post: { platform: string; text: string },
  options: SocialImageOptions
): Promise<SocialImage> {
  const recent = options.recent ?? (await recentConcepts(personaId));
  let feedback = "";
  let result: SocialImage | null = null;
  const abandoned: string[] = [];
  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    const brief = await createImageBrief(post, { persona: options.persona, settings: options.settings, recent, feedback });
    const { url } = await generateImage(
      personaId,
      { prompt: brief.prompt, aspectRatio: brief.aspect, resolution: "2K" },
      mysticStyleFor(brief.family, options.settings)
    );
    const data = await readStoredFileByUrl(url);
    const check = data ? await checkImage(personaId, data, { platform: post.platform }) : null;
    result = { url, brief, duplicate: check && check.verdict !== "ok" ? check : null };
    if (!result.duplicate) break;
    if (attempt < MAX_ATTEMPTS) abandoned.push(result.url);
    feedback = `\n\nYour last brief rendered too close to an image already used (${describeMatch("image", result.duplicate)}). Choose a clearly different subject, surface and composition.`;
  }
  // Earlier renders are not referenced by anything yet, so they would otherwise stay on disk forever.
  await Promise.all(abandoned.map(deleteStoredFileByUrl));
  return result as SocialImage;
}

export { createImageBrief } from "./brief";
export type { ImageBrief } from "./brief";
export { buildArtDirectorSystem, mysticStyleFor } from "./style";
export type { ArtContext, ArtPersona } from "./style";
