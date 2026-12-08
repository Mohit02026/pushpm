import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

// Used by Railway to decide whether a deploy is healthy; it also proves the database is reachable.
export async function GET() {
  try {
    await prisma.$queryRaw`SELECT 1`;
    return NextResponse.json({ status: "ok" });
  } catch {
    return NextResponse.json({ status: "unavailable" }, { status: 503 });
  }
}
