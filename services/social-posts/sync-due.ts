import { prisma } from "@/lib/prisma";
import { checkPlatformPost, isMockPostId } from "@/services/social-publishing";

// The sent post can take a moment to appear after the scheduled time.
const GRACE_MS = 10 * 60 * 1000;

// There is no remote to ask: a simulated post is live the moment its time passes.
function markPublishedLocally(id: string, scheduledFor: Date | null) {
  return prisma.socialPost.update({
    where: { id },
    data: { status: "published", publishedAt: scheduledFor ?? new Date(), permalink: null },
  });
}

// Posts handed to GoHighLevel go out later, so their real state is read back once they are due.
// A failed lookup leaves the post as it was; it must never break the page.
export async function syncDuePosts(personaId: string) {
  const due = await prisma.socialPost.findMany({
    where: { personaId, status: "scheduled", scheduledFor: { lte: new Date() }, externalPostId: { not: null } },
  });
  if (due.length === 0) return;
  const connections = await prisma.socialConnection.findMany({ where: { personaId }, select: { platform: true, provider: true } });
  const providerByPlatform = new Map(connections.map((c) => [c.platform, c.provider]));
  for (const post of due) {
    if (isMockPostId(post.externalPostId)) {
      await markPublishedLocally(post.id, post.scheduledFor);
      continue;
    }
    const provider = providerByPlatform.get(post.platform);
    if (provider && provider !== "ghl") continue;
    try {
      const result = await checkPlatformPost(personaId, post.externalPostId as string);
      if (result.progress === "published") {
        await prisma.socialPost.update({
          where: { id: post.id },
          data: {
            status: "published",
            publishedAt: result.publishedAt ?? post.scheduledFor,
            externalPostId: result.liveId,
            permalink: result.permalink,
          },
        });
      } else if (result.progress === "gone" && Date.now() - (post.scheduledFor?.getTime() ?? 0) < GRACE_MS) {
        continue;
      } else if (result.progress === "failed" || result.progress === "gone") {
        await prisma.socialPost.update({ where: { id: post.id }, data: { status: "failed" } });
      }
    } catch {
      continue;
    }
  }
}
