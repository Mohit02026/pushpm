import { NextResponse } from "next/server";
import { BadRequestError, readFormBody } from "@/lib/request";
import { requireSession, UnauthorizedError } from "@/services/auth/session";
import { PersonaNotFoundError } from "@/services/persona";
import { checkSchema, checkUpload, InvalidRegistryInputError } from "@/services/duplicate-check/registry";

type Params = { params: Promise<{ id: string }> };

export async function POST(request: Request, { params }: Params) {
  try {
    const session = await requireSession();
    const { id } = await params;
    const form = await readFormBody(request);
    const file = form.get("file");
    if (!(file instanceof File)) return NextResponse.json({ error: "No image provided" }, { status: 400 });

    const parsed = checkSchema.safeParse({ platform: form.get("platform") || undefined });
    if (!parsed.success) return NextResponse.json({ error: "Invalid platform" }, { status: 400 });

    return NextResponse.json(await checkUpload(session.userId, id, file, parsed.data.platform));
  } catch (err) {
    if (err instanceof BadRequestError) return NextResponse.json({ error: err.message }, { status: 400 });
    if (err instanceof UnauthorizedError) return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
    if (err instanceof PersonaNotFoundError) return NextResponse.json({ error: "Persona not found" }, { status: 404 });
    if (err instanceof InvalidRegistryInputError) return NextResponse.json({ error: err.message }, { status: 400 });
    return NextResponse.json({ error: "Something went wrong" }, { status: 500 });
  }
}
