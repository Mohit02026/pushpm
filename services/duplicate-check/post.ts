import { prisma } from "@/lib/prisma";
import { readStoredFileByUrl } from "@/services/storage";
import { makeThumb } from "./thumb";
import { checkCaption, checkImage, describeMatch, DuplicateContentError, recordUse } from "./index";

// Text-only posts are remembered by caption alone; the empty hash never matches an image.
export const NO_IMAGE_HASH = "";

export type PostGuard = { hash: string | null; thumb: string | null };

type GuardInput = {
  personaId: string;
  platform: string;
  scheduledFor: Date;
  caption: string;
  mediaUrl: string | null;
  allowSimilar?: boolean;
};

// Runs before anything is sent to the platform. Duplicates always block; "similar" blocks too
// unless a person explicitly allows it.
export async function guardPost(input: GuardInput): Promise<PostGuard> {
  const ctx = { platform: input.platform, at: input.scheduledFor };
  const caption = await checkCaption(input.personaId, input.caption, ctx);
  const data = input.mediaUrl && !/^https?:\/\//.test(input.mediaUrl) ? await readStoredFileByUrl(input.mediaUrl) : null;
  const image = data ? await checkImage(input.personaId, data, ctx) : null;

  const blocking = [
    { kind: "caption" as const, check: caption },
    ...(image ? [{ kind: "image" as const, check: image }] : []),
  ].filter(({ check }) => check.verdict === "duplicate" || (check.verdict === "similar" && !input.allowSimilar));
  if (blocking.length) {
    const severity = blocking.some(({ check }) => check.verdict === "duplicate") ? "duplicate" : "similar";
    const problems = blocking.map(({ kind, check }) => describeMatch(kind, check));
    throw new DuplicateContentError(`Blocked as a repeat: ${problems.join("; ")}`, severity);
  }
  return { hash: image?.hash ?? null, thumb: data ? await makeThumb(data) : null };
}

export async function recordPostUse(guard: PostGuard, input: Omit<GuardInput, "allowSimilar" | "mediaUrl">) {
  await recordUse(input.personaId, {
    hash: guard.hash ?? NO_IMAGE_HASH,
    source: "scheduled",
    usedAt: input.scheduledFor,
    caption: input.caption,
    platform: input.platform,
    thumb: guard.thumb,
  });
}

// Only the entry of this scheduled post: published posts keep theirs, and so does a different
// post that happens to share the caption at another time.
export function forgetPostUse(
  personaId: string,
  post: { platform: string; caption: string; scheduledFor: Date | null }
) {
  return prisma.imageFingerprint.deleteMany({
    where: {
      personaId,
      source: "scheduled",
      platform: post.platform,
      caption: post.caption,
      ...(post.scheduledFor ? { usedAt: post.scheduledFor } : {}),
    },
  });
}
