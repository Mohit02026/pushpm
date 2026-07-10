import { NextResponse } from "next/server";
import { requireSession, UnauthorizedError } from "@/services/auth/session";
import { PersonaNotFoundError } from "@/services/persona";
import { publishSocialPost, SocialPostNotFoundError } from "@/services/social-posts";

type Params = { params: Promise<{ id: string; postId: string }> };

export async function POST(_request: Request, { params }: Params) {
  try {
    const session = await requireSession();
    const { id, postId } = await params;
    const post = await publishSocialPost(session.userId, id, postId);
    return NextResponse.json(post);
  } catch (err) {
    if (err instanceof UnauthorizedError) {
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
    }
    if (err instanceof PersonaNotFoundError || err instanceof SocialPostNotFoundError) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }
    return NextResponse.json({ error: "Something went wrong" }, { status: 500 });
  }
}
