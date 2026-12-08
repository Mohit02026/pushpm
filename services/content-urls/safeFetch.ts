import dns from "node:dns";
import http from "node:http";
import https from "node:https";
import net from "node:net";

export class BlockedUrlError extends Error {
  constructor() {
    super("This URL cannot be fetched");
  }
}

const MAX_REDIRECTS = 3;
const TIMEOUT_MS = 10_000;
const MAX_BYTES = 1024 * 1024;

function ipv4Blocked(ip: string): boolean {
  const [a, b] = ip.split(".").map(Number);
  return (
    a === 0 ||
    a === 10 ||
    a === 127 ||
    a >= 224 ||
    (a === 100 && b >= 64 && b <= 127) ||
    (a === 169 && b === 254) ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168) ||
    (a === 192 && b === 0) ||
    (a === 198 && (b === 18 || b === 19))
  );
}

function expandIpv6(ip: string): number[] | null {
  let text = ip.split("%")[0].toLowerCase();
  const tail = text.match(/(\d+\.\d+\.\d+\.\d+)$/);
  if (tail) {
    const o = tail[1].split(".").map(Number);
    text = text.slice(0, -tail[1].length) + ((o[0] << 8) | o[1]).toString(16) + ":" + ((o[2] << 8) | o[3]).toString(16);
  }
  const halves = text.split("::");
  if (halves.length > 2) return null;
  const head = halves[0] ? halves[0].split(":") : [];
  const rest = halves.length === 2 && halves[1] ? halves[1].split(":") : [];
  const fill = halves.length === 2 ? 8 - head.length - rest.length : 0;
  if (fill < 0 || (halves.length === 1 && head.length !== 8)) return null;
  const groups = [...head, ...Array<string>(fill).fill("0"), ...rest].map((g) => parseInt(g, 16));
  return groups.length === 8 && groups.every((g) => Number.isInteger(g)) ? groups : null;
}

function ipv6Blocked(ip: string): boolean {
  const g = expandIpv6(ip);
  if (!g) return true;
  const embedded = `${g[6] >> 8}.${g[6] & 255}.${g[7] >> 8}.${g[7] & 255}`;
  const leading = g.slice(0, 5).every((x) => x === 0);
  if (leading && (g[5] === 0xffff || g[5] === 0)) return ipv4Blocked(embedded);
  if (g[0] === 0x64 && g[1] === 0xff9b) return ipv4Blocked(embedded);
  return (
    g.every((x) => x === 0) ||
    (g[0] & 0xfe00) === 0xfc00 ||
    (g[0] & 0xffc0) === 0xfe80 ||
    (g[0] & 0xff00) === 0xff00 ||
    g[0] === 0x2002
  );
}

export function isBlockedAddress(ip: string): boolean {
  const family = net.isIP(ip);
  if (family === 4) return ipv4Blocked(ip);
  if (family === 6) return ipv6Blocked(ip);
  return true;
}

export type Resolver = (hostname: string) => Promise<string[]>;

const systemResolver: Resolver = async (hostname) => {
  const all = await dns.promises.lookup(hostname, { all: true, verbatim: true });
  return all.map((a) => a.address);
};

function parseTarget(raw: string): URL {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new BlockedUrlError();
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") throw new BlockedUrlError();
  if (url.username || url.password) throw new BlockedUrlError();
  return url;
}

async function resolveSafe(url: URL, resolver: Resolver): Promise<string> {
  const host = url.hostname.replace(/^\[|\]$/g, "");
  const addresses = net.isIP(host) ? [host] : await resolver(host).catch(() => []);
  if (addresses.length === 0 || addresses.some(isBlockedAddress)) throw new BlockedUrlError();
  return addresses[0];
}

type RawResponse = { status: number; location: string | null; body: string };

// The socket connects to the exact address that passed the check, so a second DNS answer cannot redirect it.
function request(url: URL, address: string): Promise<RawResponse> {
  const lib = url.protocol === "https:" ? https : http;
  return new Promise((resolve, reject) => {
    const req = lib.request(
      url,
      {
        method: "GET",
        timeout: TIMEOUT_MS,
        headers: { "user-agent": "PushpromoBot/1.0", accept: "text/html,*/*;q=0.5" },
        lookup: ((_host: string, opts: { all?: boolean }, cb: (...args: unknown[]) => void) =>
          opts.all ? cb(null, [{ address, family: net.isIP(address) }]) : cb(null, address, net.isIP(address))) as never,
      } as https.RequestOptions,
      (res) => {
        const chunks: Buffer[] = [];
        let size = 0;
        const finish = () =>
          resolve({
            status: res.statusCode ?? 0,
            location: typeof res.headers.location === "string" ? res.headers.location : null,
            body: Buffer.concat(chunks).toString("utf8"),
          });
        res.on("data", (chunk: Buffer) => {
          size += chunk.length;
          if (size > MAX_BYTES) {
            chunks.push(chunk.subarray(0, chunk.length - (size - MAX_BYTES)));
            res.destroy();
            finish();
            return;
          }
          chunks.push(chunk);
        });
        res.on("end", finish);
        res.on("error", reject);
      }
    );
    req.on("timeout", () => req.destroy(new Error("timeout")));
    req.on("error", reject);
    req.end();
  });
}

export type SafeResponse = { status: number; body: string; url: string };

export async function assertSafeUrl(raw: string, resolver: Resolver = systemResolver): Promise<void> {
  await resolveSafe(parseTarget(raw), resolver);
}

export async function safeFetchText(raw: string, resolver: Resolver = systemResolver): Promise<SafeResponse> {
  let url = parseTarget(raw);
  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    const address = await resolveSafe(url, resolver);
    const res = await request(url, address);
    if (res.status >= 300 && res.status < 400 && res.location) {
      url = parseTarget(new URL(res.location, url).toString());
      continue;
    }
    return { status: res.status, body: res.body, url: url.toString() };
  }
  throw new BlockedUrlError();
}
