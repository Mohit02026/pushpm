import { prisma } from "@/lib/prisma";
import { getPersona } from "@/services/persona";
import { CONNECTION_PLATFORMS, type ConnectPlatformInput } from "./schemas";

export async function listConnections(userId: string, personaId: string) {
  await getPersona(userId, personaId);
  const records = await prisma.socialConnection.findMany({ where: { personaId } });
  const byPlatform = new Map(records.map((r) => [r.platform, r]));

  return CONNECTION_PLATFORMS.map((platform) => {
    const record = byPlatform.get(platform);
    return {
      platform,
      connected: Boolean(record),
      fakeHandle: record?.fakeHandle ?? null,
    };
  });
}

// Mock OAuth: no real provider redirect happens here. The user supplies a handle directly
// and we simulate a successful connection — swapped for real OAuth in Phase 12.
export async function connectPlatform(userId: string, personaId: string, input: ConnectPlatformInput) {
  await getPersona(userId, personaId);
  return prisma.socialConnection.upsert({
    where: { personaId_platform: { personaId, platform: input.platform } },
    create: { personaId, platform: input.platform, fakeHandle: input.handle },
    update: { fakeHandle: input.handle, connectedAt: new Date() },
  });
}
