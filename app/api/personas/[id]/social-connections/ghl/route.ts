import { NextResponse } from "next/server";
import { BadRequestError, readJsonBody } from "@/lib/request";
import { requireSession, UnauthorizedError } from "@/services/auth/session";
import { PersonaNotFoundError } from "@/services/persona";
import { connectViaGhl, ConnectionError } from "@/services/social-connections";
import { connectGhlSchema } from "@/services/social-connections/schemas";
import { GhlApiError } from "@/services/ghl/client";

type Params = { params: Promise<{ id: string }> };

export async function POST(request: Request, { params }: Params) {
  try {
    const session = await requireSession();
    const { id } = await params;
    const body = await readJsonBody(request);
    const parsed = connectGhlSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0].message }, { status: 400 });
    }

    const connected = await connectViaGhl(session.userId, id, parsed.data);
    return NextResponse.json(connected, { status: 201 });
  } catch (err) {
    if (err instanceof BadRequestError) {
      return NextResponse.json({ error: err.message }, { status: 400 });
    }
    if (err instanceof UnauthorizedError) {
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
    }
    if (err instanceof PersonaNotFoundError) {
      return NextResponse.json({ error: "Persona not found" }, { status: 404 });
    }
    if (err instanceof ConnectionError || err instanceof GhlApiError) {
      return NextResponse.json({ error: err.message }, { status: 400 });
    }
    return NextResponse.json({ error: "Something went wrong" }, { status: 500 });
  }
}
