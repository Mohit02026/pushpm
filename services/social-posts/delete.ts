import { prisma } from "@/lib/prisma";
import { getPersona } from "@/services/persona";
import { forgetPostUse } from "@/services/duplicate-check/post";
import { cancelScheduledPost, PublishError } from "@/services/social-publishing";
import { composePostText } from "@/services/social-publishing/types";
import { claimPost, releaseClaim, releaseStaleClaims } from "./claim";
import { PostAlreadyPublishedError, SocialPostNotFoundError } from "./errors";
import { syncDuePosts } from "./sync-due";

async function removeRow(personaId: string, postId: string, status: string) {
  const { count } = await prisma.socialPost.deleteMany({ where: { id: postId, personaId, status } });
  if (count === 0) throw new SocialPostNotFoundError("Post not found");
}

// A scheduled GoHighLevel post is cancelled there first, so a failure keeps it in the app
// instead of leaving an untracked post that will still go out. A published post cannot be
// taken down through GoHighLevel's API, so it is only removed here and reported as still live.
// The status change in the database is the lock: of simultaneous deletes exactly one does the
// work and the rest see the post as already gone.
export async function deleteSocialPost(userId: string, personaId: string, postId: string) {
  await getPersona(userId, personaId);
  await releaseStaleClaims(personaId);
  await syncDuePosts(personaId);
  const post = await prisma.socialPost.findFirst({ where: { id: postId, personaId } });
  if (!post || post.status === "deleting") throw new SocialPostNotFoundError("Post not found");
  if (post.status === "scheduling" || post.status === "rescheduling") {
    throw new PostAlreadyPublishedError("This post is being scheduled, try again in a moment");
  }

  const connection = await prisma.socialConnection.findUnique({
    where: { personaId_platform: { personaId, platform: post.platform } },
  });
  const stillLive = post.status === "published" && connection?.provider === "ghl";
  if (post.status !== "scheduled") {
    await removeRow(personaId, postId, post.status);
    return { cancelled: false, stillLive, platform: post.platform };
  }

  const untrackedAndPending =
    connection?.provider === "ghl" && !post.externalPostId && (post.scheduledFor?.getTime() ?? 0) > Date.now();
  if (untrackedAndPending) {
    throw new PublishError("This post is queued in GoHighLevel but its ID is unknown. Cancel it in the Social Planner first");
  }
  const where = { id: postId, personaId };
  if (!(await claimPost(where, ["scheduled"], "deleting"))) throw new SocialPostNotFoundError("Post not found");
  try {
    const cancelled = await cancelScheduledPost(personaId, connection, post.externalPostId);
    await forgetPostUse(personaId, {
      platform: post.platform,
      caption: composePostText(post),
      scheduledFor: post.scheduledFor,
    });
    await removeRow(personaId, postId, "deleting");
    return { cancelled, stillLive: false, platform: post.platform };
  } catch (err) {
    await releaseClaim(where, "deleting", "scheduled");
    throw err;
  }
}
