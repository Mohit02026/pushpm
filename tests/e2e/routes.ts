import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { imageForm } from "./client";
import { fullSettingsBody, personaPayload } from "./fixtures";
import { ROOT } from "./harness";

export type RouteInfo = { file: string; pattern: string; methods: string[] };

const METHOD_EXPORT = /export\s+(?:async\s+)?function\s+(GET|POST|PUT|PATCH|DELETE)\b/g;

function walk(dir: string, name: string, out: string[] = []) {
  for (const entry of readdirSync(dir)) {
    const full = path.join(dir, entry);
    if (statSync(full).isDirectory()) walk(full, name, out);
    else if (entry === name) out.push(full);
  }
  return out;
}

// Derived from the filesystem so a new route file is picked up without touching the tests.
export function apiRoutes(): RouteInfo[] {
  const apiDir = path.join(ROOT, "app", "api");
  return walk(apiDir, "route.ts").map((file) => {
    const pattern = "/api/" + path.relative(apiDir, path.dirname(file)).split(path.sep).filter(Boolean).join("/");
    const methods = [...readFileSync(file, "utf8").matchAll(METHOD_EXPORT)].map((m) => m[1]);
    return { file, pattern: pattern.replace(/\/$/, ""), methods };
  });
}

export function pagePatterns(): string[] {
  const dir = path.join(ROOT, "app", "dashboard");
  return walk(dir, "page.tsx").map((file) => {
    const rel = path.relative(path.join(ROOT, "app"), path.dirname(file)).split(path.sep).join("/");
    return "/" + rel;
  });
}

// Routes that are reachable without a session on purpose.
export const PUBLIC_ROUTES: Record<string, string> = {
  "/api/auth/login": "logs a user in",
  "/api/auth/register": "creates an account (open registration)",
  "/api/auth/logout": "clears the cookie",
  "/api/health": "deploy health probe",
  "/api/demo/generate": "landing page demo, canned mock text",
  "/api/files/[...path]": "media served by URL for external publishers",
};

export const API_KEY_ROUTES = (pattern: string) => pattern.startsWith("/api/open/");

export type Ids = Record<string, string>;

export function fill(pattern: string, ids: Ids) {
  return pattern.replace(/\[(?:\.\.\.)?(\w+)\]/g, (_, name: string) => ids[name] ?? "x0000000000000000000000000");
}

export type Fixture = { json?: unknown; form?: () => FormData };

const png = () => Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGP4z8DwHwAFAAH/q842iQAAAABJRU5ErkJggg==", "base64");

// A well-formed request for every known route, so authorisation (not validation) decides the answer.
export function fixtureFor(pattern: string, method: string): Fixture | null {
  const key = `${method} ${pattern.replace(/^\/api\/personas\/\[id\]/, "")}`;
  const table: Record<string, Fixture> = {
    "PUT ": { json: personaPayload("bakery", "zz") },
    "POST /calendar-events": { json: { title: "Event", date: "2027-01-10" } },
    "POST /media/generate": { json: { prompt: "A loaf of bread on a table", aspectRatio: "1:1", resolution: "1K" } },
    "POST /media/social-image": { json: { platform: "instagram", topic: "A loaf of bread on a wooden table" } },
    "POST /media/upload": { form: () => imageForm(png(), "a.png", "image/png") },
    "PUT /posting-settings": { json: fullSettingsBody() },
    "POST /social-connections": { json: { platform: "twitter", handle: "someone" } },
    "DELETE /social-connections": { json: { platform: "twitter" } },
    "POST /social-connections/ghl": { json: { platform: "facebook", locationId: "abc", token: "good-token" } },
    "POST /social-posts": { json: { platform: "facebook" } },
    "PATCH /social-posts/[postId]": { json: { hook: "Changed" } },
    "POST /social-posts/[postId]/publish": { json: { scheduledAt: "2027-01-10T09:00" } },
    "POST /social-posts/[postId]/reschedule": { json: { scheduledAt: "2027-01-10T09:00" } },
    "PATCH /social-posts/[postId]/media": { json: { mediaAssetId: null } },
    "POST /sources": { json: { url: "http://127.0.0.1:9/never" } },
    "POST /subscription": { json: { plan: "base" } },
    "POST /used-media": {
      form: () => imageForm(png(), "a.png", "image/png", { platform: "facebook", usedAt: "2026-01-01T00:00:00Z", caption: "x" }),
    },
    "POST /used-media/check": { form: () => imageForm(png(), "a.png", "image/png") },
  };
  if (table[key]) return table[key];
  const bodyless = ["GET", "DELETE"].includes(method) || /(generate|publish|sync|scrape|api-key|blogs|news)$/.test(pattern) || method === "POST";
  return bodyless ? {} : null;
}
