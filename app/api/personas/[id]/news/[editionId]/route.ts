import { NextResponse } from "next/server";
import { requireSession, UnauthorizedError } from "@/services/auth/session";
import { PersonaNotFoundError } from "@/services/persona";
import { getEdition, EditionNotFoundError } from "@/services/news";

type Params = { params: Promise<{ id: string; editionId: string }> };

export async function GET(_request: Request, { params }: Params) {
  try {
    const session = await requireSession();
    const { id, editionId } = await params;
    const edition = await getEdition(session.userId, id, editionId);
    return NextResponse.json(edition);
  } catch (err) {
    if (err instanceof UnauthorizedError) {
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
    }
    if (err instanceof PersonaNotFoundError || err instanceof EditionNotFoundError) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }
    return NextResponse.json({ error: "Something went wrong" }, { status: 500 });
  }
}
