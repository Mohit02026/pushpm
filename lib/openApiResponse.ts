import { NextResponse } from "next/server";

export function openApiSuccess(data: unknown[], meta: Record<string, unknown> = {}) {
  return NextResponse.json({ success: true, data, meta: { count: data.length, ...meta } });
}

export function openApiError(message: string, status: number) {
  return NextResponse.json({ success: false, error: message }, { status });
}
