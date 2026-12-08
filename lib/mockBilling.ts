import { NextResponse } from "next/server";

// The mock checkout grants credits without payment, so it only works where this is switched on explicitly.
export function mockBillingEnabled() {
  return process.env.ALLOW_MOCK_BILLING === "true";
}

export function mockBillingDisabledResponse() {
  return NextResponse.json({ error: "Not available" }, { status: 403 });
}
