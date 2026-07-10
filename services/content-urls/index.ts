import { prisma } from "@/lib/prisma";
import { getPersona } from "@/services/persona";
import { fetchUrlMetadata } from "./metadata";
import { scrapeSource } from "@/services/scraping";
import type { AddSourceInput } from "./schemas";

export class SourceNotFoundError extends Error {}

export function listSources(userId: string, personaId: string) {
  return getPersona(userId, personaId).then(() =>
    prisma.contentSource.findMany({
      where: { personaId },
      orderBy: { addedAt: "desc" },
    })
  );
}

export async function addSource(userId: string, personaId: string, input: AddSourceInput) {
  await getPersona(userId, personaId);
  const metadata = await fetchUrlMetadata(input.url);

  return prisma.contentSource.create({
    data: {
      personaId,
      url: input.url,
      domain: metadata.domain,
      title: metadata.title,
      summary: metadata.summary,
    },
  });
}

async function getOwnedSource(userId: string, personaId: string, sourceId: string) {
  await getPersona(userId, personaId);
  const source = await prisma.contentSource.findFirst({
    where: { id: sourceId, personaId },
  });
  if (!source) throw new SourceNotFoundError("Source not found");
  return source;
}

export async function deleteSource(userId: string, personaId: string, sourceId: string) {
  await getOwnedSource(userId, personaId, sourceId);
  await prisma.contentSource.delete({ where: { id: sourceId } });
}

export async function scrapeNow(userId: string, personaId: string, sourceId: string) {
  const source = await getOwnedSource(userId, personaId, sourceId);
  const links = await scrapeSource(source.domain);

  await prisma.scrapedLink.createMany({
    data: links.map((link) => ({
      personaId,
      sourceId,
      url: link.url,
      title: link.title,
      snippet: link.snippet,
      type: link.type,
    })),
  });

  return prisma.scrapedLink.findMany({
    where: { sourceId },
    orderBy: { scrapedAt: "desc" },
  });
}

export function listScrapedLinks(userId: string, personaId: string) {
  return getPersona(userId, personaId).then(() =>
    prisma.scrapedLink.findMany({
      where: { personaId },
      orderBy: { scrapedAt: "desc" },
    })
  );
}
