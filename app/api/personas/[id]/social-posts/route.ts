import { NextResponse } from "next/server";
import { BadRequestError, readJsonBody } from "@/lib/request";
import { requireSession, UnauthorizedError } from "@/services/auth/session";
import { PersonaNotFoundError } from "@/services/persona";
import {
  listSocialPosts,
  generateAllPlatforms,
  generateSchema,
  generateSocialPostForPlatform,
  MediaNotFoundError,
} from "@/services/social-posts";
import { InsufficientCreditsError } from "@/services/billing";
import { LlmError } from "@/services/llm/anthropic";

type Params = { params: Promise<{ id: string }> };

export async function GET(_request: Request, { params }: Params) {
  try {
    const session = await requireSession();
    const { id } = await params;
    const posts = await listSocialPosts(session.userId, id);
    return NextResponse.json(posts);
  } catch (err) {
    return handleError(err);
  }
}

export async function POST(request: Request, { params }: Params) {
  try {
    const session = await requireSession();
    const { id } = await params;
    const parsed = generateSchema.safeParse(await readJsonBody(request));
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid request" }, { status: 400 });
    }
    const { platform, ...options } = parsed.data;

    if (platform) {
      const post = await generateSocialPostForPlatform(session.userId, id, platform, options);
      return NextResponse.json(post, { status: 201 });
    }

    const posts = await generateAllPlatforms(session.userId, id, options);
    return NextResponse.json(posts, { status: 201 });
  } catch (err) {
    return handleError(err);
  }
}

function handleError(err: unknown) {
  if (err instanceof BadRequestError) {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }
  if (err instanceof UnauthorizedError) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }
  if (err instanceof PersonaNotFoundError || err instanceof MediaNotFoundError) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  if (err instanceof InsufficientCreditsError) {
    return NextResponse.json({ error: err.message }, { status: 402 });
  }
  if (err instanceof LlmError) {
    return NextResponse.json({ error: "Caption generation failed, try again" }, { status: 502 });
  }
  return NextResponse.json({ error: "Something went wrong" }, { status: 500 });
}
