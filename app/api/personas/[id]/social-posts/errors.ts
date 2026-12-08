import { NextResponse } from "next/server";
import { BadRequestError } from "@/lib/request";
import { UnauthorizedError } from "@/services/auth/session";
import { PersonaNotFoundError } from "@/services/persona";
import {
  PlatformNotConnectedError,
  PostAlreadyPublishedError,
  ScheduleTimeError,
  SocialPostNotFoundError,
} from "@/services/social-posts";
import { PublishBlockedError, PublishError, PublishRepeatError } from "@/services/social-publishing";

// Shared by the publish, reschedule and sync routes; messages are the safe, user-facing ones.
export function postErrorResponse(err: unknown) {
  if (err instanceof SyntaxError || err instanceof BadRequestError) return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  if (err instanceof UnauthorizedError) return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  if (err instanceof PersonaNotFoundError || err instanceof SocialPostNotFoundError) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  if (err instanceof PlatformNotConnectedError || err instanceof PostAlreadyPublishedError) {
    return NextResponse.json({ error: err.message }, { status: 409 });
  }
  if (err instanceof PublishRepeatError) {
    return NextResponse.json({ error: err.message, code: err.severity }, { status: 409 });
  }
  if (err instanceof PublishBlockedError || err instanceof ScheduleTimeError) {
    return NextResponse.json({ error: err.message }, { status: 422 });
  }
  if (err instanceof PublishError) return NextResponse.json({ error: err.message }, { status: 502 });
  return NextResponse.json({ error: "Something went wrong" }, { status: 500 });
}
