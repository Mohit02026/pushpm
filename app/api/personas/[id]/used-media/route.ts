import { NextResponse } from "next/server";
import { BadRequestError, readFormBody } from "@/lib/request";
import { requireSession, UnauthorizedError } from "@/services/auth/session";
import { PersonaNotFoundError } from "@/services/persona";
import { DuplicateContentError } from "@/services/duplicate-check";
import {
  addManualEntry,
  InvalidRegistryInputError,
  listRegistry,
  manualEntrySchema,
} from "@/services/duplicate-check/registry";

type Params = { params: Promise<{ id: string }> };

function errorResponse(err: unknown) {
  if (err instanceof BadRequestError) return NextResponse.json({ error: err.message }, { status: 400 });
  if (err instanceof UnauthorizedError) return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  if (err instanceof PersonaNotFoundError) return NextResponse.json({ error: "Persona not found" }, { status: 404 });
  if (err instanceof InvalidRegistryInputError) return NextResponse.json({ error: err.message }, { status: 400 });
  if (err instanceof DuplicateContentError) return NextResponse.json({ error: err.message }, { status: 409 });
  return NextResponse.json({ error: "Something went wrong" }, { status: 500 });
}

export async function GET(_request: Request, { params }: Params) {
  try {
    const session = await requireSession();
    const { id } = await params;
    return NextResponse.json(await listRegistry(session.userId, id));
  } catch (err) {
    return errorResponse(err);
  }
}

export async function POST(request: Request, { params }: Params) {
  try {
    const session = await requireSession();
    const { id } = await params;
    const form = await readFormBody(request);
    const file = form.get("file");
    if (!(file instanceof File)) return NextResponse.json({ error: "No image provided" }, { status: 400 });

    const parsed = manualEntrySchema.safeParse({
      caption: form.get("caption") ?? "",
      platform: form.get("platform"),
      usedAt: form.get("usedAt"),
      label: form.get("label") || undefined,
    });
    if (!parsed.success) return NextResponse.json({ error: "Invalid platform, date or caption" }, { status: 400 });

    const entry = await addManualEntry(session.userId, id, { file, ...parsed.data });
    return NextResponse.json(entry, { status: 201 });
  } catch (err) {
    return errorResponse(err);
  }
}
