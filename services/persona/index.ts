import { prisma } from "@/lib/prisma";
import type { PersonaInput } from "./schemas";

export class PersonaNotFoundError extends Error {}

export function listPersonas(userId: string) {
  return prisma.persona.findMany({
    where: { userId },
    orderBy: { createdAt: "desc" },
  });
}

export async function getPersona(userId: string, personaId: string) {
  const persona = await prisma.persona.findFirst({
    where: { id: personaId, userId },
  });
  if (!persona) throw new PersonaNotFoundError("Persona not found");
  return persona;
}

export function createPersona(userId: string, input: PersonaInput) {
  return prisma.persona.create({
    data: { ...input, userId },
  });
}

export async function updatePersona(userId: string, personaId: string, input: PersonaInput) {
  await getPersona(userId, personaId);
  return prisma.persona.update({
    where: { id: personaId },
    data: input,
  });
}

export async function deletePersona(userId: string, personaId: string) {
  await getPersona(userId, personaId);
  await prisma.persona.delete({ where: { id: personaId } });
}
