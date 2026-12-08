import { NextResponse } from "next/server";
import { BadRequestError, readJsonBody } from "@/lib/request";
import { requireSession, UnauthorizedError } from "@/services/auth/session";
import { getPersona, updatePersona, deletePersona, PersonaNotFoundError } from "@/services/persona";
import { personaSchema } from "@/services/persona/schemas";

type Params = { params: Promise<{ id: string }> };

export async function GET(_request: Request, { params }: Params) {
  try {
    const session = await requireSession();
    const { id } = await params;
    const persona = await getPersona(session.userId, id);
    return NextResponse.json(persona);
  } catch (err) {
    return handleError(err);
  }
}

export async function PUT(request: Request, { params }: Params) {
  try {
    const session = await requireSession();
    const { id } = await params;
    const body = await readJsonBody(request);
    const parsed = personaSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0].message }, { status: 400 });
    }

    const persona = await updatePersona(session.userId, id, parsed.data);
    return NextResponse.json(persona);
  } catch (err) {
    return handleError(err);
  }
}

export async function DELETE(_request: Request, { params }: Params) {
  try {
    const session = await requireSession();
    const { id } = await params;
    await deletePersona(session.userId, id);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleError(err);
  }
}

function handleError(err: unknown) {
  if (err instanceof BadRequestError) {
    return NextResponse.json({ error: err.message }, { status: 400 });
  }
  if (err instanceof UnauthorizedError) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }
  if (err instanceof PersonaNotFoundError) {
    return NextResponse.json({ error: "Persona not found" }, { status: 404 });
  }
  return NextResponse.json({ error: "Something went wrong" }, { status: 500 });
}
