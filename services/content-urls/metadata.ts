function extractTag(html: string, pattern: RegExp): string | null {
  const match = html.match(pattern);
  return match ? match[1].trim() : null;
}

export async function fetchUrlMetadata(url: string) {
  const domain = new URL(url).hostname.replace(/^www\./, "");

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 5000);
    const res = await fetch(url, { signal: controller.signal, redirect: "follow" });
    clearTimeout(timeout);

    if (!res.ok) throw new Error(`Fetch failed with status ${res.status}`);

    const html = await res.text();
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
  } catch {
    return {
      domain,
      title: domain,
      summary: `Content source from ${domain} (could not fetch page metadata)`,
    };
  }
}
