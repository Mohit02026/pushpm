import { NextResponse } from "next/server";
import { BadRequestError, readJsonBody } from "@/lib/request";
import { registerSchema } from "@/services/auth/schemas";
import { registerUser, AuthError } from "@/services/auth";
import { createSession } from "@/services/auth/session";

// Set ALLOW_REGISTRATION=false once the owner account exists, so a public deployment stays closed.
export async function POST(request: Request) {
  if (process.env.ALLOW_REGISTRATION === "false") {
    return NextResponse.json({ error: "Registration is closed" }, { status: 403 });
  }
  const body = await readJsonBody(request).catch((err: unknown) => {
    if (err instanceof BadRequestError) return null;
    throw err;
  });
  const parsed = registerSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0].message }, { status: 400 });
  }

  try {
    const user = await registerUser(parsed.data);
    await createSession({ userId: user.id, email: user.email });
    return NextResponse.json({ id: user.id, name: user.name, email: user.email });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: 409 });
    }
    return NextResponse.json({ error: "Something went wrong" }, { status: 500 });
  }
}
