import { randomBytes, createHash } from "crypto";
import { prisma } from "@/lib/prisma";
import { getPersona } from "@/services/persona";

const KEY_PREFIX = "pp_";

function hashKey(rawKey: string) {
  return createHash("sha256").update(rawKey).digest("hex");
}

export async function getApiKey(userId: string, personaId: string) {
  await getPersona(userId, personaId);
  const key = await prisma.apiKey.findUnique({ where: { personaId } });
  if (!key) return null;
  return { keyPrefix: key.keyPrefix, createdAt: key.createdAt };
}

export async function createApiKey(userId: string, personaId: string) {
  await getPersona(userId, personaId);

  const rawKey = `${KEY_PREFIX}${randomBytes(24).toString("hex")}`;
  const hashedKey = hashKey(rawKey);
  const keyPrefix = rawKey.slice(0, 10);

  await prisma.apiKey.upsert({
    where: { personaId },
    create: { personaId, hashedKey, keyPrefix },
    update: { hashedKey, keyPrefix, createdAt: new Date() },
  });

  return { rawKey, keyPrefix };
}

export async function revokeApiKey(userId: string, personaId: string) {
  await getPersona(userId, personaId);
  await prisma.apiKey.deleteMany({ where: { personaId } });
}

export async function resolvePersonaFromKey(rawKey: string) {
  const hashedKey = hashKey(rawKey);
  const key = await prisma.apiKey.findUnique({ where: { hashedKey } });
  return key?.personaId ?? null;
}
