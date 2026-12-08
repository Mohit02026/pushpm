import { NextResponse } from "next/server";
import { requireSession, UnauthorizedError } from "@/services/auth/session";
import { PersonaNotFoundError } from "@/services/persona";
import { listSources, addSource } from "@/services/content-urls";
import { BlockedUrlError } from "@/services/content-urls/safeFetch";
import { BadRequestError, readJsonBody } from "@/lib/request";
import { addSourceSchema } from "@/services/content-urls/schemas";

type Params = { params: Promise<{ id: string }> };

export async function GET(_request: Request, { params }: Params) {
  try {
    const session = await requireSession();
    const { id } = await params;
    const sources = await listSources(session.userId, id);
    return NextResponse.json(sources);
  } catch (err) {
    return handleError(err);
  }
}

export async function POST(request: Request, { params }: Params) {
  try {
    const session = await requireSession();
    const { id } = await params;
    const body = await readJsonBody(request);
    const parsed = addSourceSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0].message }, { status: 400 });
    }

    const source = await addSource(session.userId, id, parsed.data);
    return NextResponse.json(source, { status: 201 });
  } catch (err) {
    return handleError(err);
  }
}

function handleError(err: unknown) {
  if (err instanceof UnauthorizedError) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }
  if (err instanceof BadRequestError) {
    return NextResponse.json({ error: err.message }, { status: 400 });
  }
  if (err instanceof BlockedUrlError) {
    return NextResponse.json({ error: "This URL cannot be added" }, { status: 400 });
  }
  if (err instanceof PersonaNotFoundError) {
    return NextResponse.json({ error: "Persona not found" }, { status: 404 });
  }
  return NextResponse.json({ error: "Something went wrong" }, { status: 500 });
}
