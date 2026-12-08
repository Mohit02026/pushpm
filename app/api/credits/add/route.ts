import { NextResponse } from "next/server";
import { requireSession, UnauthorizedError } from "@/services/auth/session";
import { mockBillingDisabledResponse, mockBillingEnabled } from "@/lib/mockBilling";
import { addCredits } from "@/services/billing";

const MOCK_TOPUP_AMOUNT = 100;

// Mock payment: no real charge happens. This simulates a successful credit purchase —
// swapped for real Stripe checkout in Phase 12.
export async function POST() {
  try {
    const session = await requireSession();
    if (!mockBillingEnabled()) return mockBillingDisabledResponse();
    const credits = await addCredits(session.userId, MOCK_TOPUP_AMOUNT);
    return NextResponse.json({ credits });
  } catch (err) {
    if (err instanceof UnauthorizedError) {
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
    }
    return NextResponse.json({ error: "Something went wrong" }, { status: 500 });
  }
}
