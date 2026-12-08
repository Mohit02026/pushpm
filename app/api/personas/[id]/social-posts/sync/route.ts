import { NextResponse } from "next/server";
import { requireSession } from "@/services/auth/session";
import { syncFromGhl } from "@/services/social-posts";
import { postErrorResponse } from "../errors";

type Params = { params: Promise<{ id: string }> };

export async function POST(_request: Request, { params }: Params) {
  try {
    const session = await requireSession();
    const { id } = await params;
    return NextResponse.json(await syncFromGhl(session.userId, id));
  } catch (err) {
    return postErrorResponse(err);
  }
}
