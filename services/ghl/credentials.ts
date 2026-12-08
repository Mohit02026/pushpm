import { prisma } from "@/lib/prisma";
import { decrypt } from "@/lib/encryption";
import { findUserId, type GhlCredentials } from "./client";

export type ResolvedGhl = {
  creds: GhlCredentials;
  ghlUserId?: string;
  source: "saved" | "env";
};

const FOUND_TTL_MS = 24 * 60 * 60 * 1000;
const MISSING_TTL_MS = 5 * 60 * 1000;
const userIdCache = new Map<string, { userId?: string; expires: number }>();

// Env credentials belong to exactly one persona. Registration is open, so applying them to
// every persona would let any signed-up user publish to the shared account.
function fromEnv(personaId: string): ResolvedGhl | null {
  const { GHL_LOCATION_ID, GHL_API_KEY, GHL_USER_ID, GHL_DEFAULT_PERSONA_ID } = process.env;
  if (!GHL_LOCATION_ID || !GHL_API_KEY || GHL_DEFAULT_PERSONA_ID !== personaId) return null;
  return {
    creds: { locationId: GHL_LOCATION_ID, token: GHL_API_KEY },
    ghlUserId: GHL_USER_ID || undefined,
    source: "env",
  };
}

// A failed lookup (e.g. token without users.readonly) is remembered briefly and never blocks
// publishing: the user id is only needed if GoHighLevel insists on it.
async function lookupUserId(creds: GhlCredentials) {
  const cached = userIdCache.get(creds.locationId);
  if (cached && cached.expires > Date.now()) return cached.userId;

  const userId = await findUserId(creds).catch(() => null);
  userIdCache.set(creds.locationId, {
    userId: userId ?? undefined,
    expires: Date.now() + (userId ? FOUND_TTL_MS : MISSING_TTL_MS),
  });
  return userId ?? undefined;
}

async function loadCredentials(personaId: string): Promise<ResolvedGhl | null> {
  const saved = await prisma.ghlIntegration.findUnique({ where: { personaId } });
  if (saved) {
    return {
      creds: { locationId: saved.locationId, token: decrypt(saved.encryptedToken) },
      ghlUserId: saved.ghlUserId ?? undefined,
      source: "saved",
    };
  }
  return fromEnv(personaId);
}

// resolveUser makes a network call when no user id is configured, so only publishing asks for it.
export async function getGhlCredentials(
  personaId: string,
  options: { resolveUser?: boolean } = {}
): Promise<ResolvedGhl | null> {
  const resolved = await loadCredentials(personaId);
  if (!resolved || resolved.ghlUserId || !options.resolveUser) return resolved;
  return { ...resolved, ghlUserId: await lookupUserId(resolved.creds) };
}
