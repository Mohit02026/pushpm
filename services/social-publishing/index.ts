import { isMockPostId, publishMock } from "./mock";
import { cancelViaGhl, checkViaGhl, publishDelayMinutes, publishViaGhl } from "./ghl";
import type { PublishRequest, PublishResult } from "./types";

export { PublishError, PublishBlockedError, PublishRepeatError } from "./types";
export { isMockPostId, publishDelayMinutes };

export function publishToPlatform(request: PublishRequest): Promise<PublishResult> {
  return request.connection.provider === "ghl" ? publishViaGhl(request) : publishMock(request.scheduledFor);
}

export function checkPlatformPost(personaId: string, externalPostId: string) {
  return checkViaGhl(personaId, externalPostId);
}

// Cancels a post that has not been published yet. Returns false when there is nothing to cancel remotely.
export async function cancelScheduledPost(
  personaId: string,
  connection: PublishRequest["connection"] | null,
  externalPostId: string | null
) {
  if (connection?.provider !== "ghl" || !externalPostId) return false;
  await cancelViaGhl(personaId, externalPostId);
  return true;
}
