import { prisma } from "@/lib/prisma";
import { getPersona } from "@/services/persona";
import {
  cancelScheduledPost,
  publishToPlatform,
  isMockPostId,
  PublishError,
} from "@/services/social-publishing";
import { composePostText } from "@/services/social-publishing/types";
import type { SocialPost } from "@/app/generated/prisma";
import type { PublishRequest } from "@/services/social-publishing/types";
import { PlatformNotConnectedError, PostAlreadyPublishedError, SocialPostNotFoundError } from "./errors";
import { forgetPostUse } from "@/services/duplicate-check/post";
import { claimPost, releaseClaim, releaseStaleClaims } from "./claim";
import { syncDuePosts } from "./sync-due";
import { DEFAULT_TIMEZONE, resolveSchedule } from "./time";

export type PublishOptions = { scheduledAt?: string; allowSimilar?: boolean };

export async function personaTimezone(personaId: string) {
  const settings = await prisma.postingSettings.findUnique({ where: { personaId }, select: { timezone: true } });
  return settings?.timezone || DEFAULT_TIMEZONE;
}

async function loadPostAndConnection(personaId: string, postId: string) {
  const post = await prisma.socialPost.findFirst({ where: { id: postId, personaId } });
  if (!post) throw new SocialPostNotFoundError("Post not found");
  const connection = await prisma.socialConnection.findUnique({
    where: { personaId_platform: { personaId, platform: post.platform } },
  });
  if (!connection) throw new PlatformNotConnectedError(`Connect ${post.platform} before posting`);
  return { post, connection };
}

async function loadFresh(personaId: string, postId: string) {
  await releaseStaleClaims(personaId);
  return loadPostAndConnection(personaId, postId);
}

// The caller lost the claim race: report the winner's result when it is already visible.
async function resultOfLostClaim(personaId: string, postId: string, busyMessage: string) {
  const current = await prisma.socialPost.findFirst({ where: { id: postId, personaId } });
  if (!current) throw new SocialPostNotFoundError("Post not found");
  if (current.status === "scheduled" || current.status === "published") return current;
  throw new PostAlreadyPublishedError(busyMessage);
}

const STARTABLE = ["pending", "failed"];

export async function publishSocialPost(
  userId: string,
  personaId: string,
  postId: string,
  options: PublishOptions = {}
) {
  await getPersona(userId, personaId);
  const { post, connection } = await loadFresh(personaId, postId);
  if (!STARTABLE.includes(post.status)) {
    return resultOfLostClaim(personaId, postId, "This post is already being scheduled");
  }

  const scheduledFor = options.scheduledAt
    ? resolveSchedule(options.scheduledAt, await personaTimezone(personaId))
    : undefined;
  const where = { id: postId, personaId };
  if (!(await claimPost(where, STARTABLE, "scheduling"))) {
    return resultOfLostClaim(personaId, postId, "This post is already being scheduled");
  }
  try {
    const result = await publishToPlatform({
      personaId,
      post,
      connection,
      scheduledFor,
      allowSimilar: options.allowSimilar,
    });
    return await prisma.socialPost.update({
      where: { id: postId },
      data: result.scheduledFor
        ? { status: "scheduled", scheduledFor: result.scheduledFor, externalPostId: result.externalPostId, publishedAt: null }
        : { status: "published", publishedAt: new Date(), externalPostId: result.externalPostId },
    });
  } catch (err) {
    await releaseClaim(where, "scheduling", post.status);
    throw err;
  }
}

// Cancel first (verified), then recreate. If the recreate fails the post goes back to pending
// with its content intact, so nothing is lost and nothing stays queued by accident.
export async function rescheduleSocialPost(
  userId: string,
  personaId: string,
  postId: string,
  input: { scheduledAt: string; allowSimilar?: boolean }
) {
  await getPersona(userId, personaId);
  await syncDuePosts(personaId);
  const { post, connection } = await loadFresh(personaId, postId);
  if (post.status === "rescheduling") throw new PostAlreadyPublishedError("This post is already being rescheduled");
  if (post.status !== "scheduled") throw new PostAlreadyPublishedError("Only scheduled posts can be rescheduled");

  const scheduledFor = resolveSchedule(input.scheduledAt, await personaTimezone(personaId));
  if (isMockPostId(post.externalPostId)) {
    return prisma.socialPost.update({ where: { id: postId }, data: { scheduledFor } });
  }
  if (connection.provider !== "ghl" || !post.externalPostId) {
    throw new PublishError("This post cannot be rescheduled from here. Cancel it in the Social Planner first");
  }

  const where = { id: postId, personaId };
  if (!(await claimPost(where, ["scheduled"], "rescheduling"))) {
    throw new PostAlreadyPublishedError("This post is already being rescheduled");
  }
  try {
    await cancelScheduledPost(personaId, connection, post.externalPostId);
  } catch (err) {
    await releaseClaim(where, "rescheduling", "scheduled");
    throw err;
  }
  return recreateScheduled(post, { personaId, post, connection, scheduledFor, allowSimilar: input.allowSimilar });
}

async function recreateScheduled(post: SocialPost, request: PublishRequest & { scheduledFor: Date }) {
  const { personaId } = request;
  const where = { id: post.id, personaId };
  await forgetPostUse(personaId, {
    platform: post.platform,
    caption: composePostText(post),
    scheduledFor: post.scheduledFor,
  });
  try {
    const result = await publishToPlatform(request);
    return await prisma.socialPost.update({
      where: { id: post.id },
      data: {
        status: "scheduled",
        scheduledFor: result.scheduledFor ?? request.scheduledFor,
        externalPostId: result.externalPostId,
        publishedAt: null,
      },
    });
  } catch (err) {
    await prisma.socialPost.updateMany({
      where: { ...where, status: "rescheduling" },
      data: { status: "pending", scheduledFor: null, externalPostId: null, publishedAt: null },
    });
    throw err;
  }
}
