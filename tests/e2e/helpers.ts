import assert from "node:assert/strict";
import { prisma, type Harness, type TestPersona, type TestUser } from "./harness";
import { imageForm, type ApiResponse, type Loose } from "./client";
import { sleep } from "./fakes/util";

const LEAKS: [string, RegExp][] = [
  ["stack frame", /\bat [\w$.<>]+ \(.*:\d+:\d+\)|\.(?:js|ts|tsx):\d+/],
  ["file path", /[A-Za-z]:\\|\/home\/|\/usr\/|node_modules|\.next[\\/]/],
  ["sql", /\b(SELECT|INSERT INTO|UPDATE \w+ SET|DELETE FROM)\b/i],
  ["database", /prisma|postgres|P20\d\d|ECONNREFUSED|pg_/i],
  ["secret", /JWT_SECRET|ENCRYPTION_KEY|DATABASE_URL|x-api-key|Bearer /i],
  ["exception", /TypeError|ReferenceError|SyntaxError|Unexpected token|is not defined|undefined is not/],
];

export function leaksIn(text: string): string[] {
  return LEAKS.filter(([, pattern]) => pattern.test(text)).map(([name]) => name);
}

// Error bodies must be short, generic JSON with an `error` string and nothing internal.
export function assertGenericError(res: ApiResponse, allowed: number[], context: string) {
  assert.ok(allowed.includes(res.status), `${context}: expected ${allowed.join("/")}, got ${res.status} ${res.text.slice(0, 200)}`);
  assert.deepEqual(leaksIn(res.text), [], `${context}: error body leaks internals: ${res.text.slice(0, 300)}`);
  assert.ok(res.text.length < 600, `${context}: error body is not short (${res.text.length} chars)`);
}

// "YYYY-MM-DDTHH:mm" as the date-time input sends it: wall-clock time in the given zone.
export function localInput(instant: Date, timeZone: string) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).formatToParts(instant);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "00";
  return `${get("year")}-${get("month")}-${get("day")}T${get("hour")}:${get("minute")}`;
}

export function inLocal(timeZone: string, offsetMinutes: number) {
  return localInput(new Date(Date.now() + offsetMinutes * 60_000), timeZone);
}

export async function waitFor<T>(probe: () => Promise<T | null | undefined | false> | T | null | undefined | false, ms = 10_000, label = "condition") {
  const end = Date.now() + ms;
  for (;;) {
    const value = await probe();
    if (value) return value as T;
    if (Date.now() > end) throw new Error(`timed out waiting for ${label}`);
    await sleep(150);
  }
}

export async function uploadImage(user: TestUser, personaId: string, data: Buffer, type = "image/png", name = "pic.png") {
  const res = await user.client.postForm(`/api/personas/${personaId}/media/upload`, imageForm(data, name, type));
  assert.equal(res.status, 201, `upload failed: ${res.status} ${res.text.slice(0, 200)}`);
  return res.json() as { id: string; url: string };
}

export async function makePost(
  personaId: string,
  over: Partial<{ platform: string; hook: string; body: string; hashtags: string[]; mediaUrl: string | null; status: string }> = {}
) {
  return prisma.socialPost.create({
    data: {
      personaId,
      platform: over.platform ?? "facebook",
      hook: over.hook ?? `Hook ${Math.random().toString(36).slice(2, 8)} wiquoli`,
      body: over.body ?? `Body ${Math.random().toString(36).slice(2, 12)} suvaki telopu mirabo kefuza`,
      hashtags: over.hashtags ?? ["alpha", "beta"],
      mediaUrl: over.mediaUrl ?? null,
      status: over.status ?? "pending",
    },
  });
}

export async function connectGhl(user: TestUser, personaId: string, loc: string, platform: "facebook" | "instagram" | "linkedin" = "facebook") {
  const res = await user.client.post(`/api/personas/${personaId}/social-connections/ghl`, {
    platform,
    locationId: loc,
    token: `good-token-${loc}`,
  });
  assert.equal(res.status, 201, `ghl connect failed: ${res.status} ${res.text}`);
  return res.json() as { platform: string; handle: string }[];
}

export async function setSettings(user: TestUser, persona: TestPersona, patch: Record<string, unknown>) {
  const current = await user.client.get(`/api/personas/${persona.id}/posting-settings`);
  assert.equal(current.status, 200);
  const next = { ...current.json().settings, ...patch };
  const res = await user.client.put(`/api/personas/${persona.id}/posting-settings`, next);
  assert.equal(res.status, 200, `settings save failed: ${res.text}`);
  return res.json().settings as Loose;
}

export function scheduleAt(user: TestUser, personaId: string, postId: string, scheduledAt?: string, extra: Record<string, unknown> = {}) {
  const body = scheduledAt ? { scheduledAt, ...extra } : Object.keys(extra).length ? extra : undefined;
  return user.client.post(`/api/personas/${personaId}/social-posts/${postId}/publish`, body);
}

// Every outside call must have gone to a fake; the tripwire proxy records anything else.
export function assertNothingLeftTheMachine(harness: Harness) {
  assert.deepEqual(harness.externalAttempts(), [], "the app tried to reach a host that is not a fake");
}
