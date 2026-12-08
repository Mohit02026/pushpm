import { randomUUID } from "crypto";
import { z } from "zod";
import { saveFile } from "@/services/storage";
import { toPublishableImage } from "@/services/media/normalize";
import type { GenerateImageInput } from "./schemas";

const DEFAULT_BASE_URL = "https://api.magnific.com";
const DEFAULT_KEY_HEADER = "x-magnific-api-key";
const POLL_INTERVAL_MS = 3_000;
const MAX_WAIT_MS = 120_000;
const REQUEST_TIMEOUT_MS = 20_000;
const MAX_IMAGE_BYTES = 15 * 1024 * 1024;

const ASPECT_RATIOS: Record<GenerateImageInput["aspectRatio"], string> = {
  "1:1": "square_1_1",
  "16:9": "widescreen_16_9",
  "9:16": "social_story_9_16",
  "4:3": "classic_4_3",
  "4:5": "social_post_4_5",
};

const IMAGE_EXTENSIONS: Record<string, string> = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
};

export type MysticStyle = {
  model?: "realism" | "super_real" | "fluid" | "zen" | "flexible";
  colors?: { color: string; weight: number }[];
};

const HEX_COLOR = /^#[0-9a-f]{6}$/i;

export class ImageGenerationError extends Error {}

const taskSchema = z.object({
  data: z.object({
    task_id: z.string(),
    status: z.string(),
    generated: z.array(z.string().url()).default([]),
  }),
});

async function apiRequest(path: string, init: RequestInit = {}) {
  const apiKey = process.env.FREEPIK_API_KEY;
  if (!apiKey) throw new ImageGenerationError("Image generation is not configured");

  const baseUrl = process.env.FREEPIK_API_BASE_URL || DEFAULT_BASE_URL;
  const keyHeader = process.env.FREEPIK_API_KEY_HEADER || DEFAULT_KEY_HEADER;
  try {
    return await fetch(`${baseUrl}${path}`, {
      ...init,
      headers: { [keyHeader]: apiKey, "Content-Type": "application/json" },
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
  } catch {
    throw new ImageGenerationError("Could not reach image provider");
  }
}

async function readTask(response: Response) {
  if (!response.ok) throw new ImageGenerationError(`Image provider request failed (${response.status})`);
  const parsed = taskSchema.safeParse(await response.json().catch(() => null));
  if (!parsed.success) throw new ImageGenerationError("Unexpected response from image provider");
  return parsed.data.data;
}

async function startTask(input: GenerateImageInput, style?: MysticStyle) {
  const colors = (style?.colors ?? []).filter((entry) => HEX_COLOR.test(entry.color));
  const body = {
    prompt: input.prompt,
    aspect_ratio: ASPECT_RATIOS[input.aspectRatio],
    resolution: input.resolution.toLowerCase(),
    ...(style?.model ? { model: style.model } : {}),
    ...(colors.length ? { styling: { colors } } : {}),
  };
  return readTask(await apiRequest("/v1/ai/mystic", { method: "POST", body: JSON.stringify(body) }));
}

async function waitForImageUrl(taskId: string) {
  const deadline = Date.now() + MAX_WAIT_MS;
  while (Date.now() < deadline) {
    await new Promise((resolve) => setTimeout(resolve, POLL_INTERVAL_MS));
    const task = await readTask(await apiRequest(`/v1/ai/mystic/${encodeURIComponent(taskId)}`));
    if (task.status === "FAILED") throw new ImageGenerationError("Image generation failed");
    if (task.status === "COMPLETED" && task.generated[0]) return task.generated[0];
  }
  throw new ImageGenerationError("Image generation timed out");
}

// Provider URLs are temporary, and publishers need a stable public URL, so we keep our own copy.
async function downloadImage(url: string) {
  const response = await fetch(url, { signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) }).catch(() => null);
  const contentType = response?.headers.get("content-type")?.split(";")[0] ?? "";
  const extension = IMAGE_EXTENSIONS[contentType];
  if (!response?.ok || !extension) throw new ImageGenerationError("Could not download generated image");

  const data = Buffer.from(await response.arrayBuffer());
  if (data.length > MAX_IMAGE_BYTES) throw new ImageGenerationError("Generated image is too large");
  return { data, mimeType: contentType };
}

export async function generateImageFreepik(personaId: string, input: GenerateImageInput, style?: MysticStyle) {
  const task = await startTask(input, style);
  const imageUrl = await waitForImageUrl(task.task_id);
  const downloaded = await downloadImage(imageUrl);
  const image = await toPublishableImage(downloaded.data, downloaded.mimeType);
  const url = await saveFile(`generated/${personaId}`, `${randomUUID()}.${image.extension}`, image.data);
  return { url };
}
