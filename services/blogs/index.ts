import { prisma } from "@/lib/prisma";
import { getPersona } from "@/services/persona";
import { generateBlogPost, toPersonaContext } from "@/services/content-generation";
import { logGenerationJob } from "@/services/analytics/logJob";
import { deductCredits } from "@/services/billing";

export async function listBlogs(userId: string, personaId: string) {
  await getPersona(userId, personaId);
  return prisma.blogPost.findMany({
    where: { personaId },
    orderBy: { createdAt: "desc" },
  });
}

export async function generateBlog(userId: string, personaId: string) {
  const persona = await getPersona(userId, personaId);
  await deductCredits(userId, "blog");
  const generated = await generateBlogPost(toPersonaContext(persona));

  const blog = await prisma.blogPost.create({
    data: { personaId, ...generated },
  });
  await logGenerationJob(personaId, "blog");
  return blog;
}
