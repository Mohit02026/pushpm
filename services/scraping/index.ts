import { scrapeSourceMock, type ScrapedLinkData } from "./mock";

export type { ScrapedLinkData };

export function scrapeSource(domain: string): Promise<ScrapedLinkData[]> {
  return scrapeSourceMock(domain);
}
