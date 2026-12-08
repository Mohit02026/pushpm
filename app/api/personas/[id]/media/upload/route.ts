import { NextResponse } from "next/server";
import { BadRequestError, readFormBody } from "@/lib/request";
import { requireSession, UnauthorizedError } from "@/services/auth/session";
import { PersonaNotFoundError } from "@/services/persona";
import { uploadMedia, InvalidUploadError } from "@/services/media";

type Params = { params: Promise<{ id: string }> };

export async function POST(request: Request, { params }: Params) {
  try {
    const session = await requireSession();
    const { id } = await params;

    const formData = await readFormBody(request);
    const file = formData.get("file");
    if (!(file instanceof File)) {
      return NextResponse.json({ error: "No file provided" }, { status: 400 });
    }

    const asset = await uploadMedia(session.userId, id, file);
    return NextResponse.json(asset, { status: 201 });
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
    if (err instanceof InvalidUploadError) {
      return NextResponse.json({ error: err.message }, { status: 400 });
    }
    return NextResponse.json({ error: "Something went wrong" }, { status: 500 });
  }
}
