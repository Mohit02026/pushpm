import { NextResponse } from "next/server";
import { requireSession, UnauthorizedError } from "@/services/auth/session";
import { PersonaNotFoundError } from "@/services/persona";
import { generateMediaAsset } from "@/services/media";
import { generateImageSchema } from "@/services/image-generation";
import { InsufficientCreditsError } from "@/services/billing";

type Params = { params: Promise<{ id: string }> };

export async function POST(request: Request, { params }: Params) {
  try {
    const session = await requireSession();
    const { id } = await params;
    const body = await request.json().catch(() => null);
    const parsed = generateImageSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0].message }, { status: 400 });
    }

    const asset = await generateMediaAsset(session.userId, id, parsed.data);
    return NextResponse.json(asset, { status: 201 });
  } catch (err) {
    if (err instanceof UnauthorizedError) {
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
    }
    if (err instanceof PersonaNotFoundError) {
      return NextResponse.json({ error: "Persona not found" }, { status: 404 });
    }
    if (err instanceof InsufficientCreditsError) {
      return NextResponse.json({ error: err.message }, { status: 402 });
    }
    return NextResponse.json({ error: "Something went wrong" }, { status: 500 });
  }
}
