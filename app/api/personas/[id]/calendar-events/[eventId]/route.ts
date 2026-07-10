import { NextResponse } from "next/server";
import { requireSession, UnauthorizedError } from "@/services/auth/session";
import { PersonaNotFoundError } from "@/services/persona";
import { deleteEvent, EventNotFoundError } from "@/services/calendar";

type Params = { params: Promise<{ id: string; eventId: string }> };

export async function DELETE(_request: Request, { params }: Params) {
  try {
    const session = await requireSession();
    const { id, eventId } = await params;
    await deleteEvent(session.userId, id, eventId);
    return NextResponse.json({ ok: true });
  } catch (err) {
    if (err instanceof UnauthorizedError) {
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
    }
    if (err instanceof PersonaNotFoundError || err instanceof EventNotFoundError) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }
    return NextResponse.json({ error: "Something went wrong" }, { status: 500 });
  }
}
