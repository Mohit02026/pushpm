import { z } from "zod";

const DEFAULT_BASE_URL = "https://api.anthropic.com";
const API_VERSION = "2023-06-01";
const REQUEST_TIMEOUT_MS = 90_000;

export class LlmError extends Error {}

const responseSchema = z.object({
  content: z.array(z.object({ type: z.string(), text: z.string().optional() })),
});

export function artDirectorModel() {
  return process.env.ANTHROPIC_MODEL_ART || "claude-sonnet-5-5";
}

export function captionModel() {
  return process.env.ANTHROPIC_MODEL_CAPTION || "claude-haiku-5-5";
}

export async function completeText(input: { model: string; system: string; user: string; maxTokens?: number }) {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) throw new LlmError("Text generation is not configured");

  let response: Response;
  try {
    response = await fetch(`${process.env.ANTHROPIC_API_BASE_URL || DEFAULT_BASE_URL}/v1/messages`, {
      method: "POST",
      headers: { "x-api-key": apiKey, "anthropic-version": API_VERSION, "content-type": "application/json" },
      body: JSON.stringify({
        model: input.model,
        max_tokens: input.maxTokens ?? 4000,
        system: input.system,
        messages: [{ role: "user", content: input.user }],
      }),
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
  } catch {
    throw new LlmError("Could not reach the text model");
  }
  if (!response.ok) throw new LlmError(`Text model request failed (${response.status})`);

  const parsed = responseSchema.safeParse(await response.json().catch(() => null));
  const text = parsed.success ? parsed.data.content.map((block) => block.text ?? "").join("") : "";
  if (!text.trim()) throw new LlmError("Text model returned nothing");
  return text;
}

// Models sometimes wrap JSON in a code fence or add a sentence around it.
export function extractJson(text: string): unknown {
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start === -1 || end <= start) throw new LlmError("Text model did not return JSON");
  try {
    return JSON.parse(text.slice(start, end + 1));
  } catch {
    throw new LlmError("Text model returned invalid JSON");
  }
}
