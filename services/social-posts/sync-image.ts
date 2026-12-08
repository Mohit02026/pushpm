const MAX_BYTES = 15 * 1024 * 1024;
const TIMEOUT_MS = 20_000;

function isPrivateHost(hostname: string) {
  const host = hostname.toLowerCase();
  if (host === "localhost" || host.endsWith(".localhost") || host.endsWith(".local") || host.endsWith(".internal")) {
    return true;
  }
  if (host.includes(":")) return true;
  const octets = host.split(".").map(Number);
  if (octets.length !== 4 || octets.some((n) => !Number.isInteger(n))) return false;
  const [a, b] = octets;
  return a === 10 || a === 127 || a === 0 || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168);
}

// Only public https hosts, plus the configured GoHighLevel base host so a local stand-in can be tested.
function isAllowedUrl(raw: string) {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return false;
  }
  const override = process.env.GHL_API_BASE_URL;
  if (override && url.origin === new URL(override).origin) return true;
  return url.protocol === "https:" && !isPrivateHost(url.hostname);
}

function isPngOrJpeg(data: Buffer) {
  const png = data.length > 4 && data.readUInt32BE(0) === 0x89504e47;
  const jpeg = data.length > 3 && data[0] === 0xff && data[1] === 0xd8 && data[2] === 0xff;
  return png || jpeg;
}

async function readCapped(response: Response) {
  if (!response.body) return null;
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of response.body as unknown as AsyncIterable<Uint8Array>) {
    size += chunk.length;
    if (size > MAX_BYTES) return null;
    chunks.push(Buffer.from(chunk));
  }
  return Buffer.concat(chunks);
}

// Returns null for anything that cannot be fingerprinted; the post is still imported.
export async function downloadRegistryImage(url: string): Promise<Buffer | null> {
  if (!isAllowedUrl(url)) return null;
  try {
    const response = await fetch(url, { redirect: "error", signal: AbortSignal.timeout(TIMEOUT_MS) });
    const declared = Number(response.headers.get("content-length") ?? 0);
    if (!response.ok || declared > MAX_BYTES) return null;
    const data = await readCapped(response);
    return data && isPngOrJpeg(data) ? data : null;
  } catch {
    return null;
  }
}
