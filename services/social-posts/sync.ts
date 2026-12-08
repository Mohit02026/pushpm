import { prisma } from "@/lib/prisma";
import { getPersona } from "@/services/persona";
import { GhlApiError, listScheduledPosts, type ScheduledGhlPost } from "@/services/ghl/client";
import { getGhlCredentials } from "@/services/ghl/credentials";
import { PublishError } from "@/services/social-publishing";
import { recordUse } from "@/services/duplicate-check";
import { fingerprintImage } from "@/services/duplicate-check/fingerprint";
import { makeThumb } from "@/services/duplicate-check/thumb";
import { splitCaption } from "./generate";
import { downloadRegistryImage } from "./sync-image";

const TRAILING_TAGS = /(?:^|\s)((?:#[\p{L}\p{N}_]+\s*)+)$/u;

export function parseSummary(summary: string) {
  const text = summary.trim();
  const match = TRAILING_TAGS.exec(text);
  const hashtags = match ? [...match[1].matchAll(/#([\p{L}\p{N}_]+)/gu)].map((tag) => tag[1]) : [];
  const caption = match ? text.slice(0, match.index).trim() : text;
  const { hook, body } = splitCaption(caption);
  return { hook: hook || "Imported post", body, hashtags };
}

async function remember(personaId: string, platform: string, remote: ScheduledGhlPost, image: Buffer) {
  const hash = await fingerprintImage(image);
  const existing = await prisma.imageFingerprint.findFirst({
    where: { personaId, hash, platform, source: "scheduled", usedAt: remote.scheduledFor },
  });
  if (existing) return;
  await recordUse(personaId, { hash, source: "scheduled", usedAt: remote.scheduledFor, caption: remote.summary, platform, thumb: await makeThumb(image) });
}

// Posts queued in GoHighLevel outside the app become tracked rows, and their image joins the
// duplicate registry so the app never repeats them.
export async function syncFromGhl(userId: string, personaId: string) {
  await getPersona(userId, personaId);
  const resolved = await getGhlCredentials(personaId);
  if (!resolved) throw new PublishError("GoHighLevel is not connected, reconnect it");

  const connections = await prisma.socialConnection.findMany({ where: { personaId, provider: "ghl" } });
  const platformByAccount = new Map(
    connections.flatMap((c) => (c.externalAccountId ? [[c.externalAccountId, c.platform] as const] : []))
  );
  let remotePosts: ScheduledGhlPost[];
  try {
    remotePosts = await listScheduledPosts(resolved.creds);
  } catch (err) {
    if (err instanceof GhlApiError) throw new PublishError(err.message);
    throw err;
  }

  const tracked = await prisma.socialPost.findMany({
    where: { personaId, externalPostId: { in: remotePosts.map((post) => post.id) } },
    select: { externalPostId: true },
  });
  const knownIds = new Set(tracked.map((post) => post.externalPostId));

  let imported = 0;
  let skipped = 0;
  let registered = 0;
  for (const remote of remotePosts) {
    const platform = remote.accountIds.map((id) => platformByAccount.get(id)).find(Boolean);
    if (!platform || knownIds.has(remote.id)) {
      skipped++;
      continue;
    }
    await prisma.socialPost.create({
      data: {
        personaId,
        platform,
        ...parseSummary(remote.summary),
        status: "scheduled",
        externalPostId: remote.id,
        scheduledFor: remote.scheduledFor,
        mediaUrl: remote.mediaUrls[0] ?? null,
      },
    });
    imported++;
    const image = remote.mediaUrls[0] ? await downloadRegistryImage(remote.mediaUrls[0]) : null;
    if (image) {
      await remember(personaId, platform, remote, image).then(() => registered++, () => undefined);
    }
  }
  return { imported, skipped, registered };
}
