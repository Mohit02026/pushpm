import { NextResponse } from "next/server";
import { z } from "zod";
import { BadRequestError, readJsonBody } from "@/lib/request";
import { requireSession, UnauthorizedError } from "@/services/auth/session";
import { PersonaNotFoundError } from "@/services/persona";
import {
  attachPostMedia,
  MediaNotFoundError,
  PostAlreadyPublishedError,
  SocialPostNotFoundError,
} from "@/services/social-posts";

type Params = { params: Promise<{ id: string; postId: string }> };

const attachSchema = z.object({ mediaAssetId: z.string().min(1).max(64).nullable() }).strict();

export async function PATCH(request: Request, { params }: Params) {
  try {
    const session = await requireSession();
    const { id, postId } = await params;
    const parsed = attachSchema.safeParse(await readJsonBody(request));
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid request" }, { status: 400 });
    }

    const post = await attachPostMedia(session.userId, id, postId, parsed.data.mediaAssetId);
    return NextResponse.json(post);
  } catch (err) {
    if (err instanceof BadRequestError) {
      return NextResponse.json({ error: "Invalid request" }, { status: 400 });
    }
    if (err instanceof UnauthorizedError) {
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
    }
    if (
      err instanceof PersonaNotFoundError ||
      err instanceof SocialPostNotFoundError ||
      err instanceof MediaNotFoundError
    ) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }
    if (err instanceof PostAlreadyPublishedError) {
      return NextResponse.json({ error: err.message }, { status: 409 });
    }
    return NextResponse.json({ error: "Something went wrong" }, { status: 500 });
  }
}
