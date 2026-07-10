import { prisma } from "@/lib/prisma";

const FAILURE_RATE = 0.05;

export function logGenerationJob(personaId: string, type: string, platform?: string) {
  const succeeded = Math.random() >= FAILURE_RATE;
  return prisma.generationJob.create({
    data: { personaId, type, succeeded, platform },
  });
}
