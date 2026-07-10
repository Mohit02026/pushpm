import { NextResponse } from "next/server";
import { requireSession, UnauthorizedError } from "@/services/auth/session";
import { PersonaNotFoundError } from "@/services/persona";
import {
  listSocialPosts,
  generateAllPlatforms,
  generateSocialPostForPlatform,
  PLATFORMS,
} from "@/services/social-posts";
import { InsufficientCreditsError } from "@/services/billing";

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
    const body = await request.json().catch(() => ({}));
    const platform = typeof body?.platform === "string" ? body.platform : undefined;

    if (platform) {
      if (!PLATFORMS.includes(platform as (typeof PLATFORMS)[number])) {
        return NextResponse.json({ error: "Invalid platform" }, { status: 400 });
      }
      const post = await generateSocialPostForPlatform(session.userId, id, platform);
      return NextResponse.json(post, { status: 201 });
    }

    const posts = await generateAllPlatforms(session.userId, id);
    return NextResponse.json(posts, { status: 201 });
  } catch (err) {
    return handleError(err);
  }
}

function handleError(err: unknown) {
  if (err instanceof UnauthorizedError) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }
  if (err instanceof PersonaNotFoundError) {
    return NextResponse.json({ error: "Persona not found" }, { status: 404 });
  }
  if (err instanceof InsufficientCreditsError) {
    return NextResponse.json({ error: err.message }, { status: 402 });
  }
  return NextResponse.json({ error: "Something went wrong" }, { status: 500 });
}
