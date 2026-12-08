import { NextResponse } from "next/server";
import { BadRequestError, readJsonBody } from "@/lib/request";
import { z } from "zod";
import { requireSession, UnauthorizedError } from "@/services/auth/session";
import { PersonaNotFoundError } from "@/services/persona";
import { generateSocialImageAsset } from "@/services/media";
import { ImageGenerationError } from "@/services/image-generation";
import { InsufficientCreditsError } from "@/services/billing";
import { LlmError } from "@/services/llm/anthropic";

type Params = { params: Promise<{ id: string }> };

const socialImageSchema = z
  .object({
    platform: z.enum(["instagram", "facebook", "linkedin"]),
    topic: z.string().trim().min(10, "Topic must be at least 10 characters").max(1500),
  })
  .strict();

export async function POST(request: Request, { params }: Params) {
  try {
    const session = await requireSession();
    const { id } = await params;
    const parsed = socialImageSchema.safeParse(await readJsonBody(request));
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0].message }, { status: 400 });
    }

    const result = await generateSocialImageAsset(session.userId, id, parsed.data);
    return NextResponse.json(result, { status: 201 });
  } catch (err) {
    if (err instanceof BadRequestError) {
      return NextResponse.json({ error: err.message }, { status: 400 });
    }
    if (err instanceof UnauthorizedError) {
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
    }
    if (err instanceof PersonaNotFoundError) {
      return NextResponse.json({ error: "Persona not found" }, { status: 404 });
    }
    if (err instanceof InsufficientCreditsError) {
      return NextResponse.json({ error: err.message, code: "insufficient_credits" }, { status: 402 });
    }
    if (err instanceof ImageGenerationError) {
      return NextResponse.json({ error: err.message }, { status: 502 });
    }
    if (err instanceof LlmError) {
      return NextResponse.json({ error: "The art director could not write a brief. Try again." }, { status: 502 });
    }
    return NextResponse.json({ error: "Something went wrong" }, { status: 500 });
  }
}
