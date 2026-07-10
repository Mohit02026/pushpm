import { prisma } from "@/lib/prisma";
import { getPersona } from "@/services/persona";

function dateKey(date: Date) {
  return date.toISOString().slice(0, 10);
}

function buildTrend(jobs: { type: string; createdAt: Date }[], days: number) {
  const buckets = new Map<string, { total: number; blog: number; social: number; news: number; media: number }>();

  for (let i = days - 1; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    buckets.set(dateKey(d), { total: 0, blog: 0, social: 0, news: 0, media: 0 });
  }

  for (const job of jobs) {
    const key = dateKey(job.createdAt);
    const bucket = buckets.get(key);
    if (!bucket) continue;
    bucket.total += 1;
    if (job.type === "blog") bucket.blog += 1;
    if (job.type === "social") bucket.social += 1;
    if (job.type === "news") bucket.news += 1;
    if (job.type === "media") bucket.media += 1;
  }

  return Array.from(buckets.entries()).map(([date, counts]) => ({ date, ...counts }));
}

function buildExecutionQuality(jobs: { succeeded: boolean; createdAt: Date }[], days: number) {
  const buckets = new Map<string, { succeeded: number; failed: number }>();

  for (let i = days - 1; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    buckets.set(dateKey(d), { succeeded: 0, failed: 0 });
  }

  for (const job of jobs) {
    const key = dateKey(job.createdAt);
    const bucket = buckets.get(key);
    if (!bucket) continue;
    if (job.succeeded) bucket.succeeded += 1;
    else bucket.failed += 1;
  }

  return Array.from(buckets.entries()).map(([date, counts]) => ({ date, ...counts }));
}

function buildPlatformMix(posts: { platform: string }[]) {
  const counts = new Map<string, number>();
  for (const post of posts) {
    counts.set(post.platform, (counts.get(post.platform) ?? 0) + 1);
  }
  return Array.from(counts.entries()).map(([platform, count]) => ({ platform, count }));
}

export async function getGlobalStats(userId: string) {
  const personas = await prisma.persona.findMany({ where: { userId }, select: { id: true } });
  const personaIds = personas.map((p) => p.id);

  const [jobs, blogCount, newsEditions, socialCount, mediaCount, connections] = await Promise.all([
    prisma.generationJob.findMany({ where: { personaId: { in: personaIds } } }),
    prisma.blogPost.count({ where: { personaId: { in: personaIds } } }),
    prisma.newsEdition.findMany({ where: { personaId: { in: personaIds } }, select: { itemCount: true } }),
    prisma.socialPost.count({ where: { personaId: { in: personaIds } } }),
    prisma.mediaAsset.count({ where: { personaId: { in: personaIds } } }),
    prisma.socialConnection.findMany({ where: { personaId: { in: personaIds } } }),
  ]);

  const succeeded = jobs.filter((j) => j.succeeded).length;
  const newsItemCount = newsEditions.reduce((sum, e) => sum + e.itemCount, 0);

  const platformCounts = connections.reduce<Record<string, number>>((acc, c) => {
    acc[c.platform] = (acc[c.platform] ?? 0) + 1;
    return acc;
  }, {});

  return {
    totalGenerations: {
      count: jobs.length,
      succeeded,
      failed: jobs.length - succeeded,
      successRate: jobs.length ? Math.round((succeeded / jobs.length) * 1000) / 10 : 100,
    },
    outputInventory: {
      total: blogCount + newsItemCount + mediaCount + socialCount,
      blogs: blogCount,
      news: newsItemCount,
      images: mediaCount,
      socialPosts: socialCount,
    },
    personaCoverage: {
      count: personaIds.length,
      automated: connections.length > 0 ? new Set(connections.map((c) => c.personaId)).size : 0,
    },
    connectedAccounts: {
      count: connections.length,
      byPlatform: platformCounts,
    },
  };
}

export async function getGlobalTrend(userId: string, days = 14) {
  const personas = await prisma.persona.findMany({ where: { userId }, select: { id: true } });
  const personaIds = personas.map((p) => p.id);
  const since = new Date();
  since.setDate(since.getDate() - days);

  const jobs = await prisma.generationJob.findMany({
    where: { personaId: { in: personaIds }, createdAt: { gte: since } },
    select: { type: true, createdAt: true },
  });

  return buildTrend(jobs, days);
}

export async function getGlobalPlatformMix(userId: string) {
  const personas = await prisma.persona.findMany({ where: { userId }, select: { id: true } });
  const posts = await prisma.socialPost.findMany({
    where: { personaId: { in: personas.map((p) => p.id) } },
    select: { platform: true },
  });
  return buildPlatformMix(posts);
}

export async function getGlobalExecutionQuality(userId: string, days = 14) {
  const personas = await prisma.persona.findMany({ where: { userId }, select: { id: true } });
  const since = new Date();
  since.setDate(since.getDate() - days);

  const jobs = await prisma.generationJob.findMany({
    where: { personaId: { in: personas.map((p) => p.id) }, createdAt: { gte: since } },
    select: { succeeded: true, createdAt: true },
  });

  return buildExecutionQuality(jobs, days);
}

export async function getPersonaStats(userId: string, personaId: string) {
  await getPersona(userId, personaId);

  const [jobs, blogCount, newsEditions, socialCount, mediaCount, connections] = await Promise.all([
    prisma.generationJob.findMany({ where: { personaId } }),
    prisma.blogPost.count({ where: { personaId } }),
    prisma.newsEdition.findMany({ where: { personaId }, select: { itemCount: true } }),
    prisma.socialPost.count({ where: { personaId } }),
    prisma.mediaAsset.count({ where: { personaId } }),
    prisma.socialConnection.count({ where: { personaId } }),
  ]);

  const succeeded = jobs.filter((j) => j.succeeded).length;
  const failedByType = jobs
    .filter((j) => !j.succeeded)
    .reduce<Record<string, number>>((acc, j) => {
      acc[j.type] = (acc[j.type] ?? 0) + 1;
      return acc;
    }, {});
  const topFailure = Object.entries(failedByType).sort((a, b) => b[1] - a[1])[0];
  const newsItemCount = newsEditions.reduce((sum, e) => sum + e.itemCount, 0);

  return {
    totalJobs: { count: jobs.length, succeeded, failed: jobs.length - succeeded },
    outputs: { total: blogCount + newsItemCount + mediaCount + socialCount },
    connectedAccounts: { count: connections },
    topFailure: topFailure ? { type: topFailure[0], count: topFailure[1] } : null,
  };
}

export async function getPersonaTrend(userId: string, personaId: string, days = 30) {
  await getPersona(userId, personaId);
  const since = new Date();
  since.setDate(since.getDate() - days);

  const jobs = await prisma.generationJob.findMany({
    where: { personaId, createdAt: { gte: since } },
    select: { type: true, createdAt: true },
  });

  return buildTrend(jobs, days);
}

export async function getPersonaPlatformMix(userId: string, personaId: string) {
  await getPersona(userId, personaId);
  const posts = await prisma.socialPost.findMany({ where: { personaId }, select: { platform: true } });
  return buildPlatformMix(posts);
}
