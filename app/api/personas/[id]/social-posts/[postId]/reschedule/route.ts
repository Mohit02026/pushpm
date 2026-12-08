import { NextResponse } from "next/server";
import { readJsonBody } from "@/lib/request";
import { requireSession } from "@/services/auth/session";
import { rescheduleSchema, rescheduleSocialPost } from "@/services/social-posts";
import { postErrorResponse } from "../../errors";

type Params = { params: Promise<{ id: string; postId: string }> };

export async function POST(request: Request, { params }: Params) {
  try {
    const session = await requireSession();
    const { id, postId } = await params;
    const parsed = rescheduleSchema.safeParse(await readJsonBody(request));
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid request" }, { status: 400 });
    }
    const post = await rescheduleSocialPost(session.userId, id, postId, parsed.data);
    return NextResponse.json(post);
  } catch (err) {
    return postErrorResponse(err);
  }
}
