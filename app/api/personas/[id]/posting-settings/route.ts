import { NextResponse } from "next/server";
import { BadRequestError, readJsonBody } from "@/lib/request";
import { requireSession, UnauthorizedError } from "@/services/auth/session";
import { PersonaNotFoundError } from "@/services/persona";
import { getPostingSettingsWithSuggestions, savePostingSettings } from "@/services/posting-settings";
import { postingSettingsSchema } from "@/services/posting-settings/schemas";

type Params = { params: Promise<{ id: string }> };

export async function GET(_request: Request, { params }: Params) {
  try {
    const session = await requireSession();
    const { id } = await params;
    return NextResponse.json(await getPostingSettingsWithSuggestions(session.userId, id));
  } catch (err) {
    return handleError(err);
  }
}

export async function PUT(request: Request, { params }: Params) {
  try {
    const session = await requireSession();
    const { id } = await params;
    const body = await readJsonBody(request);
    const parsed = postingSettingsSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0].message }, { status: 400 });
    }
    return NextResponse.json({ settings: await savePostingSettings(session.userId, id, parsed.data) });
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
