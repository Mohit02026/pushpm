import { z } from "zod";
import { captionModel, completeText, extractJson, LlmError } from "@/services/llm/anthropic";
import type { PersonaContext } from "@/services/content-generation";
import type { PostingSettingsData } from "@/services/posting-settings/load";
import type { CaptionPlatform } from "./platforms";
import { buildCaptionSystem } from "./style";
import { mergeHashtags, validateCaption } from "./validate";

export { CAPTION_PLATFORMS, isCaptionPlatform, type CaptionPlatform } from "./platforms";

const captionSchema = z.object({
  caption: z.string().min(20).max(4000),
  hashtags: z.array(z.string().min(1).max(40)).max(15).default([]),
});

export type SocialCaption = { caption: string; hashtags: string[] };

export type CaptionRequest = {
  platform: CaptionPlatform;
  theme: string;
  imageDescription: string;
  persona: PersonaContext;
  settings: PostingSettingsData;
  // Names what was wrong with an earlier draft, e.g. a repeat of past wording.
  avoid?: string;
};

const MAX_ATTEMPTS = 3;

async function draftCaption(request: CaptionRequest, feedback: string) {
  const avoid = request.avoid ? `\n\n${request.avoid}` : "";
  const text = await completeText({
    model: captionModel(),
    system: buildCaptionSystem(request),
    user: `Platform: ${request.platform}\nTheme: ${request.theme}\nImage (for context only): ${request.imageDescription}${avoid}${feedback}`,
    maxTokens: 4000,
  });
  const parsed = captionSchema.safeParse(extractJson(text));
  if (!parsed.success) throw new LlmError("Caption model returned an unusable caption");
  return parsed.data;
}

// Limits are enforced here because models drift past them; a retry names every miss.
export async function generateCaption(request: CaptionRequest): Promise<SocialCaption> {
  let feedback = "";
  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    const draft = await draftCaption(request, feedback);
    const caption = draft.caption.trim();
    const hashtags = mergeHashtags(draft.hashtags, request.settings, request.platform);
    const problems = validateCaption(caption, hashtags, request.platform, request.settings);
    if (problems.length === 0) return { caption, hashtags };
    feedback = `\n\nYour last draft was rejected:\n${problems.map((p) => `- ${p}`).join("\n")}\nWrite a corrected version.`;
  }
  throw new LlmError(`Caption did not meet the ${request.platform} rules`);
}
