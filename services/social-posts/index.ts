import { prisma } from "@/lib/prisma";
import { getPersona } from "@/services/persona";
import { generateSocialPost, toPersonaContext } from "@/services/content-generation";
import { logGenerationJob } from "@/services/analytics/logJob";
import { deductCredits } from "@/services/billing";

export const PLATFORMS = ["instagram", "twitter", "linkedin"] as const;

export class SocialPostNotFoundError extends Error {}
export class PlatformNotConnectedError extends Error {}

export async function listSocialPosts(userId: string, personaId: string) {
  await getPersona(userId, personaId);
  return prisma.socialPost.findMany({
    where: { personaId },
    orderBy: { createdAt: "desc" },
  });
}

export async function generateSocialPostForPlatform(
  userId: string,
  personaId: string,
  platform: string
) {
  const persona = await getPersona(userId, personaId);
  await deductCredits(userId, "social");
  const generated = await generateSocialPost(toPersonaContext(persona), platform);

  const post = await prisma.socialPost.create({
    data: { personaId, platform, ...generated },
  });
  await logGenerationJob(personaId, "social", platform);
  return post;
}

export async function generateAllPlatforms(userId: string, personaId: string) {
  const posts = [];
  for (const platform of PLATFORMS) {
    posts.push(await generateSocialPostForPlatform(userId, personaId, platform));
  }
  return posts;
}

export async function publishSocialPost(userId: string, personaId: string, postId: string) {
  await getPersona(userId, personaId);
  const post = await prisma.socialPost.findFirst({ where: { id: postId, personaId } });
  if (!post) throw new SocialPostNotFoundError("Post not found");

  const connection = await prisma.socialConnection.findUnique({
    where: { personaId_platform: { personaId, platform: post.platform } },
  });
  if (!connection) {
    throw new PlatformNotConnectedError(`Connect ${post.platform} before posting`);
  }

  return prisma.socialPost.update({
    where: { id: postId },
    data: { status: "published" },
  });
}
