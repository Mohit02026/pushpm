import { NextResponse } from "next/server";
import { loginSchema } from "@/services/auth/schemas";
import { verifyCredentials, AuthError } from "@/services/auth";
import { createSession } from "@/services/auth/session";

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const parsed = loginSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0].message }, { status: 400 });
  }

  try {
    const user = await verifyCredentials(parsed.data);
    await createSession({ userId: user.id, email: user.email });
    return NextResponse.json({ id: user.id, name: user.name, email: user.email });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: 401 });
    }
    return NextResponse.json({ error: "Something went wrong" }, { status: 500 });
  }
}
