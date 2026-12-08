import { prisma } from "@/lib/prisma";
import { getPersona } from "@/services/persona";
import { generateSocialPostForPlatform } from "./generate";
import {
  MediaNotFoundError,
  PostAlreadyPublishedError,
  SocialPostNotFoundError,
} from "./errors";
import { releaseStaleClaims } from "./claim";
import { syncDuePosts } from "./sync-due";
import type { UpdatePostInput } from "./schemas";

export const PLATFORMS = ["instagram", "facebook", "twitter", "linkedin"] as const;

export * from "./errors";
export { deleteSocialPost } from "./delete";
export { generateSocialPostForPlatform, type GenerateOptions } from "./generate";
export { personaTimezone, publishSocialPost, rescheduleSocialPost } from "./schedule";
export { syncFromGhl } from "./sync";
export { DEFAULT_TIMEZONE } from "./time";
export { generateSchema, publishSchema, rescheduleSchema, updatePostSchema } from "./schemas";

export async function listSocialPosts(userId: string, personaId: string) {
  await getPersona(userId, personaId);
  await releaseStaleClaims(personaId);
  await syncDuePosts(personaId);
  return prisma.socialPost.findMany({
    where: { personaId },
    orderBy: { createdAt: "desc" },
  });
}

export async function generateAllPlatforms(
  userId: string,
  personaId: string,
  options: { theme?: string; mediaAssetId?: string } = {}
) {
  const posts = [];
  for (const platform of PLATFORMS) {
    posts.push(await generateSocialPostForPlatform(userId, personaId, platform, options));
  }
  return posts;
}

// mediaAssetId is looked up in this persona's gallery, never trusted as a URL from the client.
export async function attachPostMedia(
  userId: string,
  personaId: string,
  postId: string,
  mediaAssetId: string | null
) {
  await getPersona(userId, personaId);
  const post = await prisma.socialPost.findFirst({ where: { id: postId, personaId } });
  if (!post) throw new SocialPostNotFoundError("Post not found");
  if (post.status !== "pending") throw new PostAlreadyPublishedError("Post is already scheduled or published");

  let mediaUrl: string | null = null;
  if (mediaAssetId) {
    const asset = await prisma.mediaAsset.findFirst({ where: { id: mediaAssetId, personaId } });
    if (!asset) throw new MediaNotFoundError("Image not found");
    mediaUrl = asset.url;
  }
  return prisma.socialPost.update({ where: { id: postId }, data: { mediaUrl } });
}

// Only pending posts are editable; the status check is part of the write so a post that was
// scheduled a moment earlier cannot be changed underneath GoHighLevel.
export async function updateSocialPost(userId: string, personaId: string, postId: string, input: UpdatePostInput) {
  await getPersona(userId, personaId);
  const post = await prisma.socialPost.findFirst({ where: { id: postId, personaId } });
  if (!post) throw new SocialPostNotFoundError("Post not found");

  const data = {
    ...(input.hook !== undefined ? { hook: input.hook } : {}),
    ...(input.body !== undefined ? { body: input.body } : {}),
    ...(input.hashtags !== undefined ? { hashtags: [...new Set(input.hashtags.map((tag) => tag.replace(/^#/, "")))] } : {}),
  };
  const result = await prisma.socialPost.updateMany({ where: { id: postId, personaId, status: "pending" }, data });
  if (result.count === 0) throw new PostAlreadyPublishedError("Only pending posts can be edited");
  return prisma.socialPost.findUniqueOrThrow({ where: { id: postId } });
}
