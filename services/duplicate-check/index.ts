import { prisma } from "@/lib/prisma";
import { fingerprintImage, hammingDistance } from "./fingerprint";
import { captionSimilarity } from "./text";

// Thresholds come from measured data: unrelated images in this brand's feed differ by 18 to 28 of
// 64 bits, while a re-encoded copy differs by under 5.
const DUPLICATE_MAX_BITS = 10;
const SIMILAR_MAX_BITS = 17;
const CAPTION_DUPLICATE = 0.6;
const CAPTION_SIMILAR = 0.35;
// The same image or caption on the other platform around the same time is one campaign.
const CROSS_POST_HOURS = 48;

export type Verdict = "ok" | "similar" | "duplicate";
export type Context = { platform?: string; at?: Date };
export type Match = { label: string | null; source: string; platform: string | null; usedAt: Date; score: number };
export type Check = { verdict: Verdict; matches: Match[] };

// severity "similar" can be overridden by a person; "duplicate" cannot.
export class DuplicateContentError extends Error {
  constructor(message: string, readonly severity: "similar" | "duplicate" = "duplicate") {
    super(message);
  }
}

type Row = { label: string | null; source: string; platform: string | null; usedAt: Date };

function isSameCampaign(row: Row, ctx: Context) {
  if (!ctx.platform || !ctx.at || !row.platform || row.platform === ctx.platform) return false;
  return Math.abs(row.usedAt.getTime() - ctx.at.getTime()) <= CROSS_POST_HOURS * 3_600_000;
}

export async function checkImage(personaId: string, data: Buffer, ctx: Context = {}): Promise<Check & { hash: string }> {
  const hash = await fingerprintImage(data);
  const rows = await prisma.imageFingerprint.findMany({
    where: { personaId, hash: { not: "" } },
    select: { label: true, source: true, platform: true, usedAt: true, hash: true },
  });
  const matches = rows
    .filter((row) => !isSameCampaign(row, ctx))
    .map((row) => ({ ...row, score: hammingDistance(hash, row.hash) }))
    .filter((row) => row.score <= SIMILAR_MAX_BITS)
    .sort((a, b) => a.score - b.score)
    .map(({ label, source, platform, usedAt, score }) => ({ label, source, platform, usedAt, score }));
  const verdict = !matches.length ? "ok" : matches[0].score <= DUPLICATE_MAX_BITS ? "duplicate" : "similar";
  return { verdict, matches, hash };
}

export async function checkCaption(personaId: string, caption: string, ctx: Context = {}): Promise<Check> {
  const rows = await prisma.imageFingerprint.findMany({
    where: { personaId, caption: { not: null } },
    select: { label: true, source: true, platform: true, usedAt: true, caption: true },
  });
  const matches = rows
    .filter((row) => !isSameCampaign(row, ctx))
    .map((row) => ({ ...row, score: captionSimilarity(caption, row.caption ?? "") }))
    .filter((row) => row.score >= CAPTION_SIMILAR)
    .sort((a, b) => b.score - a.score)
    .map(({ label, source, platform, usedAt, score }) => ({ label, source, platform, usedAt, score }));
  const verdict = !matches.length ? "ok" : matches[0].score >= CAPTION_DUPLICATE ? "duplicate" : "similar";
  return { verdict, matches };
}

export type UseRecord = {
  hash: string;
  source: "history" | "scheduled" | "posted";
  usedAt: Date;
  caption?: string;
  platform?: string;
  label?: string;
  family?: string;
  concept?: string;
  keywords?: string[];
  thumb?: string | null;
};

export async function recordUse(personaId: string, entry: UseRecord) {
  await prisma.imageFingerprint.create({ data: { personaId, ...entry } });
}

export async function recentConcepts(personaId: string, limit = 12) {
  const rows = await prisma.imageFingerprint.findMany({
    where: { personaId, concept: { not: null } },
    orderBy: { usedAt: "desc" },
    take: limit,
    select: { concept: true, family: true },
  });
  return rows.flatMap((row) => (row.concept ? [{ concept: row.concept, family: row.family }] : []));
}

export function describeMatch(kind: "image" | "caption", check: Check) {
  const top = check.matches[0];
  const when = top.usedAt.toISOString().slice(0, 10);
  const score = kind === "image" ? `${top.score}/64 bits apart` : `${Math.round(top.score * 100)}% same wording`;
  return `${kind} too close to ${top.label ?? top.source} (${top.platform ?? "any platform"}, ${when}, ${score})`;
}
