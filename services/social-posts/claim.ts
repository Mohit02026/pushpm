import { prisma } from "@/lib/prisma";

// A post being worked on carries a transient status and the claim time in publishedAt (unused until
// a post is published), so a crash cannot strand it: an old claim is treated as abandoned.
export const CLAIM_TTL_MS = 5 * 60 * 1000;

export const IN_PROGRESS = ["scheduling", "rescheduling", "deleting"] as const;

type Where = { id: string; personaId: string };

export async function releaseStaleClaims(personaId: string) {
  const stale = { personaId, publishedAt: { lt: new Date(Date.now() - CLAIM_TTL_MS) } };
  await prisma.socialPost.updateMany({
    where: { ...stale, status: "scheduling" },
    data: { status: "pending", publishedAt: null },
  });
  await prisma.socialPost.updateMany({
    where: { ...stale, status: { in: ["rescheduling", "deleting"] }, externalPostId: { not: null } },
    data: { status: "scheduled", publishedAt: null },
  });
  await prisma.socialPost.updateMany({
    where: { ...stale, status: { in: ["rescheduling", "deleting"] }, externalPostId: null },
    data: { status: "pending", publishedAt: null },
  });
}

// The conditional update is the lock: exactly one concurrent caller sees count 1.
export async function claimPost(where: Where, from: string[], to: (typeof IN_PROGRESS)[number]) {
  const { count } = await prisma.socialPost.updateMany({
    where: { ...where, status: { in: from } },
    data: { status: to, publishedAt: new Date() },
  });
  return count === 1;
}

export async function releaseClaim(where: Where, from: (typeof IN_PROGRESS)[number], to: string) {
  await prisma.socialPost.updateMany({ where: { ...where, status: from }, data: { status: to, publishedAt: null } });
}
