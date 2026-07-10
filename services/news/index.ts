import { prisma } from "@/lib/prisma";
import { getPersona } from "@/services/persona";
import { generateNewsEdition, toPersonaContext } from "@/services/content-generation";
import { logGenerationJob } from "@/services/analytics/logJob";
import { deductCredits } from "@/services/billing";

export class EditionNotFoundError extends Error {}

export async function listEditions(userId: string, personaId: string) {
  await getPersona(userId, personaId);
  return prisma.newsEdition.findMany({
    where: { personaId },
    orderBy: { generatedAt: "desc" },
  });
}

export async function getEdition(userId: string, personaId: string, editionId: string) {
  await getPersona(userId, personaId);
  const edition = await prisma.newsEdition.findFirst({
    where: { id: editionId, personaId },
  });
  if (!edition) throw new EditionNotFoundError("Edition not found");
  return edition;
}

export async function generateEdition(userId: string, personaId: string) {
  const persona = await getPersona(userId, personaId);
  await deductCredits(userId, "news");
  const generated = await generateNewsEdition(toPersonaContext(persona));

  const edition = await prisma.newsEdition.create({
    data: { personaId, ...generated },
  });
  await logGenerationJob(personaId, "news");
  return edition;
}
