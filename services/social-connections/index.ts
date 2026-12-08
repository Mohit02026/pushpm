import { prisma } from "@/lib/prisma";
import { encrypt } from "@/lib/encryption";
import { getPersona } from "@/services/persona";
import { listAccounts, type GhlAccount } from "@/services/ghl/client";
import { getGhlCredentials } from "@/services/ghl/credentials";
import {
  CONNECTION_PLATFORMS,
  GHL_PLATFORMS,
  type ConnectGhlInput,
  type ConnectPlatformInput,
} from "./schemas";

export class ConnectionError extends Error {}

export async function listConnections(userId: string, personaId: string) {
  await getPersona(userId, personaId);
  const [records, resolved] = await Promise.all([
    prisma.socialConnection.findMany({ where: { personaId } }),
    getGhlCredentials(personaId),
  ]);
  const byPlatform = new Map(records.map((r) => [r.platform, r]));

  return CONNECTION_PLATFORMS.map((platform) => {
    const record = byPlatform.get(platform);
    return {
      platform,
      connected: Boolean(record),
      handle: record?.handle ?? null,
      provider: record?.provider ?? null,
      hasSavedGhl: Boolean(resolved),
    };
  });
}

// Simulated connection for platforms without a real integration yet.
// GoHighLevel platforms are excluded so a mock connection can never be mistaken for a live one.
export async function connectPlatform(userId: string, personaId: string, input: ConnectPlatformInput) {
  await getPersona(userId, personaId);
  if ((GHL_PLATFORMS as readonly string[]).includes(input.platform)) {
    throw new ConnectionError("This platform connects through GoHighLevel");
  }
  return prisma.socialConnection.upsert({
    where: { personaId_platform: { personaId, platform: input.platform } },
    create: { personaId, platform: input.platform, handle: input.handle },
    update: { handle: input.handle, provider: "mock", externalAccountId: null, connectedAt: new Date() },
  });
}

function pickAccount(accounts: GhlAccount[], platform: string) {
  const usable = accounts.filter(
    (account) => account.platform === platform && account.active !== false && !account.isExpired
  );
  return usable.find((account) => account.type === "page") ?? usable[0];
}

async function resolveCredentials(personaId: string, input: ConnectGhlInput) {
  if (input.locationId && input.token) {
    return {
      creds: { locationId: input.locationId, token: input.token },
      ghlUserId: input.ghlUserId,
      source: "input" as const,
    };
  }
  const resolved = await getGhlCredentials(personaId);
  if (!resolved) throw new ConnectionError("Enter your GoHighLevel Location ID and token");
  return resolved;
}

// Verifies the token against GoHighLevel before storing anything, so a bad token
// never leaves a half-connected state. One sub-account connects every supported
// platform it has, so LinkedIn, Facebook and Instagram share one set of credentials.
export async function connectViaGhl(userId: string, personaId: string, input: ConnectGhlInput) {
  await getPersona(userId, personaId);
  const resolved = await resolveCredentials(personaId, input);
  const accounts = await listAccounts(resolved.creds);

  const found = GHL_PLATFORMS.flatMap((platform) => {
    const account = pickAccount(accounts, platform);
    return account ? [{ platform, account }] : [];
  });
  if (!found.some((item) => item.platform === input.platform)) {
    throw new ConnectionError(`No active ${input.platform} account is connected in this GoHighLevel sub-account`);
  }

  const integration = {
    locationId: resolved.creds.locationId,
    encryptedToken: encrypt(resolved.creds.token),
    ghlUserId: input.ghlUserId || undefined,
  };
  // Env credentials stay in the environment; only user-supplied tokens are stored.
  const saveIntegration =
    resolved.source === "input"
      ? [prisma.ghlIntegration.upsert({ where: { personaId }, create: { personaId, ...integration }, update: integration })]
      : [];

  await prisma.$transaction([
    ...saveIntegration,
    ...found.map(({ platform, account }) => {
      const data = { handle: account.name, provider: "ghl", externalAccountId: account.id };
      return prisma.socialConnection.upsert({
        where: { personaId_platform: { personaId, platform } },
        create: { personaId, platform, ...data },
        update: { ...data, connectedAt: new Date() },
      });
    }),
  ]);

  return found.map(({ platform, account }) => ({ platform, handle: account.name }));
}

export async function disconnectPlatform(userId: string, personaId: string, platform: string) {
  await getPersona(userId, personaId);
  await prisma.socialConnection.deleteMany({ where: { personaId, platform } });
  const remaining = await prisma.socialConnection.count({ where: { personaId, provider: "ghl" } });
  if (remaining === 0) {
    await prisma.ghlIntegration.deleteMany({ where: { personaId } });
  }
}
