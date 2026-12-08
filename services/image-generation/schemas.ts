import { z } from "zod";

export const aspectRatioOptions = ["1:1", "16:9", "9:16", "4:3", "4:5"] as const;
export const resolutionOptions = ["1K", "2K"] as const;

export const generateImageSchema = z.object({
  prompt: z.string().trim().min(10, "Prompt must be at least 10 characters").max(2000),
  aspectRatio: z.enum(aspectRatioOptions).default("16:9"),
  resolution: z.enum(resolutionOptions).default("2K"),
});

export type GenerateImageInput = z.infer<typeof generateImageSchema>;

const ASPECT_DIMENSIONS: Record<(typeof aspectRatioOptions)[number], { width: number; height: number }> = {
  "1:1": { width: 1024, height: 1024 },
  "16:9": { width: 1344, height: 756 },
  "9:16": { width: 756, height: 1344 },
  "4:3": { width: 1200, height: 900 },
  "4:5": { width: 1024, height: 1280 },
};

export function dimensionsFor(aspectRatio: GenerateImageInput["aspectRatio"], resolution: GenerateImageInput["resolution"]) {
  const base = ASPECT_DIMENSIONS[aspectRatio];
  const scale = resolution === "2K" ? 1 : 0.6;
  return { width: Math.round(base.width * scale), height: Math.round(base.height * scale) };
}
