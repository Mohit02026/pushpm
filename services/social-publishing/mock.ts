import { randomUUID } from "node:crypto";
import type { PublishResult } from "./types";

const MOCK_ID_PREFIX = "mock_";

export function isMockPostId(externalPostId: string | null) {
  return externalPostId?.startsWith(MOCK_ID_PREFIX) ?? false;
}

// Simulated publish for platforms that have no real integration yet. A requested time is
// honoured exactly like a real scheduler would: the post waits, then the due-sync marks it live.
export async function publishMock(scheduledFor?: Date): Promise<PublishResult> {
  if (!scheduledFor) return { externalPostId: null, scheduledFor: null };
  return { externalPostId: `${MOCK_ID_PREFIX}${randomUUID()}`, scheduledFor };
}
