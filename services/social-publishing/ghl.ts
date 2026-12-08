import {
  createPost,
  deletePost,
  findChildPost,
  findPostId,
  getPost,
  GhlApiError,
  uploadMedia,
  type GhlCredentials,
} from "@/services/ghl/client";
import { getGhlCredentials } from "@/services/ghl/credentials";
import { prisma } from "@/lib/prisma";
import { readStoredFileByUrl } from "@/services/storage";
import { DuplicateContentError } from "@/services/duplicate-check";
import { guardPost, recordPostUse } from "@/services/duplicate-check/post";
import { buildImageIdentity, formalizeImage, slugify, type ImageIdentity } from "@/services/media/formalize";
import {
  composePostText,
  PublishBlockedError,
  PublishError,
  PublishRepeatError,
  type PublishRequest,
  type PublishResult,
} from "./types";

// GoHighLevel only accepts JPEG and PNG on all three platforms, never WebP.
const MEDIA_TYPES: Record<string, string> = {
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
};

const MIN_DELAY_MINUTES = 2;
const DEFAULT_DELAY_MINUTES = 5;

// Posts are scheduled a few minutes ahead instead of published instantly. GoHighLevel can
// cancel a scheduled post cleanly, but it cannot take a published one down from the platform.
export function publishDelayMinutes() {
  const configured = Number(process.env.POST_DELAY_MINUTES);
  if (!Number.isFinite(configured) || configured <= 0) return DEFAULT_DELAY_MINUTES;
  return Math.max(MIN_DELAY_MINUTES, Math.round(configured));
}

const uploadedUrls = new Map<string, { url: string; type: string }>();

// Every local image goes through formalizeImage first: platform-sized, our own title and
// metadata, nothing embedded by the generator. Uploads are reused within a process so
// Facebook and Instagram posts sharing an image do not create two copies.
async function hostedImage(creds: GhlCredentials, mediaUrl: string, identity: ImageIdentity) {
  const cacheKey = `${creds.locationId}:${mediaUrl}:${identity.title}`;
  const cached = uploadedUrls.get(cacheKey);
  if (cached) return cached;

  const original = await readStoredFileByUrl(mediaUrl);
  if (!original) throw new PublishBlockedError("The attached image file is missing, attach it again");
  const image = await formalizeImage(original, identity);
  const url = await uploadMedia(creds, {
    data: image.data,
    filename: `${slugify(identity.title)}.${image.extension}`,
    mimeType: image.mimeType,
  });
  const hosted = { url, type: image.mimeType };
  uploadedUrls.set(cacheKey, hosted);
  return hosted;
}

async function buildMedia(creds: GhlCredentials, personaId: string, post: PublishRequest["post"]) {
  if (!post.mediaUrl) {
    if (post.platform === "instagram") {
      throw new PublishBlockedError("Instagram posts need an image. Attach one first");
    }
    return undefined;
  }
  const extension = post.mediaUrl.split("?")[0].split(".").pop()?.toLowerCase() ?? "";
  if (!MEDIA_TYPES[extension]) {
    throw new PublishBlockedError("Attach a PNG or JPEG image to publish");
  }
  if (/^https?:\/\//.test(post.mediaUrl)) return [{ url: post.mediaUrl, type: MEDIA_TYPES[extension] }];

  const persona = await prisma.persona.findUnique({ where: { id: personaId }, select: { name: true } });
  const identity = buildImageIdentity(persona?.name ?? "Pushpromo", post);
  const hosted = await hostedImage(creds, post.mediaUrl, identity);
  // Alt text is only documented for LinkedIn media items.
  const altText = post.platform === "linkedin" ? identity.description : undefined;
  return [{ ...hosted, ...(altText ? { altText } : {}) }];
}

async function requireCredentials(personaId: string) {
  const resolved = await getGhlCredentials(personaId, { resolveUser: true });
  if (!resolved) {
    throw new PublishError("GoHighLevel is not connected, reconnect it");
  }
  return resolved;
}

async function recoverPostId(
  creds: GhlCredentials,
  personaId: string,
  lookup: { summary: string; accountId: string; scheduledFor: Date }
) {
  const tracked = await prisma.socialPost.findMany({
    where: { personaId, externalPostId: { not: null } },
    select: { externalPostId: true },
  });
  const knownIds = new Set(tracked.flatMap((post) => (post.externalPostId ? [post.externalPostId] : [])));
  try {
    return await findPostId(creds, { ...lookup, knownIds });
  } catch {
    return null;
  }
}

async function guardOrBlock(input: Parameters<typeof guardPost>[0]) {
  try {
    return await guardPost(input);
  } catch (err) {
    if (err instanceof DuplicateContentError) throw new PublishRepeatError(err.message, err.severity);
    throw err;
  }
}

// The post is already scheduled at this point; failing here would invite a retry and a true duplicate.
async function rememberUse(guard: Parameters<typeof recordPostUse>[0], input: Parameters<typeof recordPostUse>[1]) {
  try {
    await recordPostUse(guard, input);
  } catch {
    return;
  }
}

export async function publishViaGhl({
  personaId,
  post,
  connection,
  scheduledFor: requestedTime,
  allowSimilar,
}: PublishRequest): Promise<PublishResult> {
  if (!connection.externalAccountId) {
    throw new PublishError("GoHighLevel connection is incomplete, reconnect it");
  }
  const resolved = await requireCredentials(personaId);
  const summary = composePostText(post);
  const scheduledFor = requestedTime ?? new Date(Date.now() + publishDelayMinutes() * 60 * 1000);
  const guard = await guardOrBlock({
    personaId,
    platform: post.platform,
    scheduledFor,
    caption: summary,
    mediaUrl: post.mediaUrl,
    allowSimilar,
  });

  try {
    const media = await buildMedia(resolved.creds, personaId, post);
    const lookup = { summary, accountId: connection.externalAccountId, scheduledFor };
    // A create that timed out may still have been stored; adopting it keeps a retry from queueing a second copy.
    const adopted = await recoverPostId(resolved.creds, personaId, lookup);
    const externalPostId = adopted ?? (await createAndTrack(resolved.creds, personaId, lookup, {
      userId: resolved.ghlUserId,
      media,
    }));
    await rememberUse(guard, { personaId, platform: post.platform, scheduledFor, caption: summary });
    return { externalPostId, scheduledFor };
  } catch (err) {
    if (err instanceof GhlApiError) throw new PublishError(err.message);
    throw err;
  }
}

async function createAndTrack(
  creds: GhlCredentials,
  personaId: string,
  lookup: { summary: string; accountId: string; scheduledFor: Date },
  extra: { userId?: string; media?: { url: string; type: string; altText?: string }[] }
) {
  const created = await createPost(creds, {
    accountIds: [lookup.accountId],
    summary: lookup.summary,
    media: extra.media,
    userId: extra.userId,
    scheduleDate: lookup.scheduledFor,
  });
  return created.externalPostId ?? (await recoverPostId(creds, personaId, lookup));
}

export type PostProgress =
  | { progress: "scheduled" | "failed" | "gone" }
  | { progress: "published"; liveId: string; permalink: string | null; publishedAt: Date | null };

// After publishing, GoHighLevel flags the original record deleted and tracks the sent post
// through a child record. So the child decides the outcome; a deleted original with no child
// means the post was cancelled.
export async function checkViaGhl(personaId: string, externalPostId: string): Promise<PostProgress> {
  const resolved = await requireCredentials(personaId);
  try {
    const child = await findChildPost(resolved.creds, externalPostId);
    if (child?.status === "published") {
      return { progress: "published", liveId: child.id, permalink: child.permalink, publishedAt: child.publishedAt };
    }
    if (child?.status === "failed") return { progress: "failed" };

    const original = await getPost(resolved.creds, externalPostId);
    if (original.deleted) return { progress: "gone" };
    return { progress: original.status === "failed" ? "failed" : "scheduled" };
  } catch (err) {
    if (err instanceof GhlApiError) throw new PublishError(err.message);
    throw err;
  }
}

// Only meaningful for posts that have not gone out yet. The delete is verified, because
// GoHighLevel answers "Deleted Post" even when it did nothing.
export async function cancelViaGhl(personaId: string, externalPostId: string) {
  const resolved = await requireCredentials(personaId);
  try {
    await deletePost(resolved.creds, externalPostId);
    const state = await getPost(resolved.creds, externalPostId);
    if (!state.deleted) {
      throw new PublishError("GoHighLevel did not cancel the post. Cancel it in the Social Planner");
    }
  } catch (err) {
    if (err instanceof GhlApiError) throw new PublishError(err.message);
    throw err;
  }
}
