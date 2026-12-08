import { NextResponse } from "next/server";
import { BadRequestError, readJsonBody } from "@/lib/request";
import { requireSession, UnauthorizedError } from "@/services/auth/session";
import { listPersonas, createPersona } from "@/services/persona";
import { personaSchema } from "@/services/persona/schemas";

export async function GET() {
  try {
    const session = await requireSession();
    const personas = await listPersonas(session.userId);
    return NextResponse.json(personas);
  } catch (err) {
    if (err instanceof BadRequestError) {
      return NextResponse.json({ error: err.message }, { status: 400 });
    }
    if (err instanceof UnauthorizedError) {
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
    }
    return NextResponse.json({ error: "Something went wrong" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const session = await requireSession();
    const body = await readJsonBody(request);
    const parsed = personaSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0].message }, { status: 400 });
    }

    const persona = await createPersona(session.userId, parsed.data);
    return NextResponse.json(persona, { status: 201 });
  } catch (err) {
    if (err instanceof UnauthorizedError) {
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
    }
    return NextResponse.json({ error: "Something went wrong" }, { status: 500 });
  }
}
