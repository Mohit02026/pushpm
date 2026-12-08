import { NextResponse } from "next/server";
import { readJsonBody } from "@/lib/request";
import { requireSession } from "@/services/auth/session";
import { deleteSocialPost, updatePostSchema, updateSocialPost } from "@/services/social-posts";
import { postErrorResponse } from "../errors";

type Params = { params: Promise<{ id: string; postId: string }> };

export async function PATCH(request: Request, { params }: Params) {
  try {
    const session = await requireSession();
    const { id, postId } = await params;
    const parsed = updatePostSchema.safeParse(await readJsonBody(request));
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid request" }, { status: 400 });
    }
    const post = await updateSocialPost(session.userId, id, postId, parsed.data);
    return NextResponse.json(post);
  } catch (err) {
    return postErrorResponse(err);
  }
}

export async function DELETE(_request: Request, { params }: Params) {
  try {
    const session = await requireSession();
    const { id, postId } = await params;
    const result = await deleteSocialPost(session.userId, id, postId);
    return NextResponse.json(result);
  } catch (err) {
    return postErrorResponse(err);
  }
}
