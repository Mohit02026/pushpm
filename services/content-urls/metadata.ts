import { BlockedUrlError, safeFetchText } from "./safeFetch";

function extractTag(html: string, pattern: RegExp): string | null {
  const match = html.match(pattern);
  return match ? match[1].trim() : null;
}

export async function fetchUrlMetadata(url: string) {
  const domain = new URL(url).hostname.replace(/^www\./, "");

  try {
    const res = await safeFetchText(url);
    if (res.status < 200 || res.status >= 300) throw new Error(`Fetch failed with status ${res.status}`);

    const html = res.body;
    const title = extractTag(html, /<title[^>]*>([^<]*)<\/title>/i) ?? domain;
    const description =
      extractTag(
        html,
        /<meta\s+name=["']description["']\s+content=["']([^"']*)["']/i
      ) ??
      extractTag(
        html,
        /<meta\s+content=["']([^"']*)["']\s+name=["']description["']/i
      ) ??
      `Content source from ${domain}`;

    return { domain, title, summary: description };
  } catch (err) {
    if (err instanceof BlockedUrlError) throw err;
    return {
      domain,
      title: domain,
      summary: `Content source from ${domain} (could not fetch page metadata)`,
    };
  }
}
