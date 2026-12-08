import { NextResponse } from "next/server";
import { BadRequestError, readJsonBody } from "@/lib/request";
import { mockBillingDisabledResponse, mockBillingEnabled } from "@/lib/mockBilling";
import { requireSession, UnauthorizedError } from "@/services/auth/session";
import { getPersona, PersonaNotFoundError } from "@/services/persona";
import { getSubscription, choosePlan } from "@/services/billing";
import { choosePlanSchema } from "@/services/billing/schemas";

type Params = { params: Promise<{ id: string }> };

export async function GET(_request: Request, { params }: Params) {
  try {
    const session = await requireSession();
    const { id } = await params;
    const subscription = await getSubscription(session.userId, id);
    return NextResponse.json(subscription);
  } catch (err) {
    return handleError(err);
  }
}

export async function POST(request: Request, { params }: Params) {
  try {
    const session = await requireSession();
    const { id } = await params;
    await getPersona(session.userId, id);
    const body = await readJsonBody(request);
    const parsed = choosePlanSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0].message }, { status: 400 });
    }
    if (!mockBillingEnabled()) return mockBillingDisabledResponse();

    const subscription = await choosePlan(session.userId, id, parsed.data.plan);
    return NextResponse.json(subscription, { status: 201 });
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
