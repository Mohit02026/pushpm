import { NextResponse } from "next/server";
import { requireSession, UnauthorizedError } from "@/services/auth/session";
import { PersonaNotFoundError } from "@/services/persona";
import { deleteEntry, RegistryEntryNotFoundError } from "@/services/duplicate-check/registry";

type Params = { params: Promise<{ id: string; entryId: string }> };

export async function DELETE(_request: Request, { params }: Params) {
  try {
    const session = await requireSession();
    const { id, entryId } = await params;
    await deleteEntry(session.userId, id, entryId);
    return NextResponse.json({ ok: true });
  } catch (err) {
    if (err instanceof UnauthorizedError) return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
    if (err instanceof PersonaNotFoundError || err instanceof RegistryEntryNotFoundError) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }
    return NextResponse.json({ error: "Something went wrong" }, { status: 500 });
  }
}
