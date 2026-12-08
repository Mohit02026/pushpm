import { z } from "zod";
import { artDirectorModel, completeText, extractJson, LlmError } from "@/services/llm/anthropic";
import { buildArtDirectorSystem, type ArtContext } from "./style";

export const imageBriefSchema = z.object({
  family: z.enum(["A", "C"]),
  concept: z.string().min(5).max(300),
  prompt: z.string().min(40).max(1500),
  aspect: z.enum(["1:1", "4:5"]),
  title: z.string().min(3).max(120),
  alt_text: z.string().min(5).max(200),
  keywords: z.array(z.string().min(1).max(40)).min(1).max(12),
  risk_flags: z.array(z.string()).default([]),
});

export type ImageBrief = z.infer<typeof imageBriefSchema>;

export type BriefOptions = ArtContext & {
  recent?: { concept: string; family: string | null }[];
  feedback?: string;
};

function recentBlock(recent: BriefOptions["recent"]) {
  if (!recent?.length) return "";
  const lines = recent.map((item) => `- ${item.concept}`).join("\n");
  return `\n\nIMAGES ALREADY USED (do not repeat their subject, surface or composition):\n${lines}`;
}

export async function createImageBrief(
  post: { platform: string; text: string },
  options: BriefOptions
): Promise<ImageBrief> {
  const text = await completeText({
    model: artDirectorModel(),
    system: buildArtDirectorSystem(options),
    user: `Platform: ${post.platform}\n\nPost text:\n${post.text}${recentBlock(options.recent)}${options.feedback ?? ""}`,
    maxTokens: 4000,
  });
  const parsed = imageBriefSchema.safeParse(extractJson(text));
  if (!parsed.success) throw new LlmError("Art director returned an unusable brief");
  return parsed.data;
}
