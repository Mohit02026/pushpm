// End-to-end harness. Starts fake Anthropic, Freepik and GoHighLevel servers plus a tripwire proxy,
// then runs the production build (`next start`) with every external base URL pointed at the fakes.
// Run: npx tsx --test tests/e2e/*.test.ts   (E2E_SKIP_BUILD=1 reuses .next, E2E_FORCE_BUILD=1 rebuilds)
import "./env";
import { spawn, spawnSync, type ChildProcess } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import { sleep } from "./fakes/util";
import { FakeAnthropic } from "./fakes/anthropic";
import { FakeFreepik } from "./fakes/freepik";
import { FakeGhl } from "./fakes/ghl";
import { Tripwire } from "./fakes/tripwire";
import { Client, type Loose } from "./client";
import { BAKERY_SETTINGS, personaPayload, type CompanyKind } from "./fixtures";

import { prisma } from "@/lib/prisma";
export const ROOT = path.resolve(__dirname, "..", "..");
const LOCK_DIR = path.join(os.tmpdir(), "pushpm-e2e-startup.lock");


export { prisma };

export type TestUser = { id: string; email: string; password: string; name: string; client: Client };
export type TestPersona = { id: string; name: string; kind: CompanyKind };

function newestMtime(dir: string, skip: Set<string>): number {
  let newest = 0;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (skip.has(entry.name)) continue;
    const full = path.join(dir, entry.name);
    newest = Math.max(newest, entry.isDirectory() ? newestMtime(full, skip) : statSync(full).mtimeMs);
  }
  return newest;
}

function buildIsStale() {
  const buildId = path.join(ROOT, ".next", "BUILD_ID");
  if (process.env.E2E_FORCE_BUILD === "1") return true;
  if (!existsSync(buildId)) return true;
  if (process.env.E2E_SKIP_BUILD === "1") return false;
  const built = statSync(buildId).mtimeMs;
  const skip = new Set(["node_modules", "generated", ".next", "storage"]);
  const sources = ["app", "components", "services", "lib", "public"].filter((d) => existsSync(path.join(ROOT, d)));
  const newest = Math.max(
    ...sources.map((d) => newestMtime(path.join(ROOT, d), skip)),
    statSync(path.join(ROOT, "prisma", "schema.prisma")).mtimeMs,
    statSync(path.join(ROOT, "proxy.ts")).mtimeMs,
    statSync(path.join(ROOT, "package.json")).mtimeMs
  );
  return newest > built;
}

async function withStartupLock<T>(work: () => Promise<T>): Promise<T> {
  const deadline = Date.now() + 15 * 60_000;
  for (;;) {
    try {
      mkdirSync(LOCK_DIR);
      break;
    } catch {
      if (existsSync(LOCK_DIR) && Date.now() - statSync(LOCK_DIR).mtimeMs > 15 * 60_000) rmSync(LOCK_DIR, { recursive: true, force: true });
      if (Date.now() > deadline) throw new Error("timed out waiting for the e2e startup lock");
      await sleep(400);
    }
  }
  try {
    return await work();
  } finally {
    rmSync(LOCK_DIR, { recursive: true, force: true });
  }
}

function portIsFree(port: number) {
  return new Promise<boolean>((resolve) => {
    const probe = net.createServer();
    probe.once("error", () => resolve(false));
    probe.listen(port, "127.0.0.1", () => probe.close(() => resolve(true)));
  });
}

async function pickPort() {
  for (let port = 4100; port < 4200; port++) if (await portIsFree(port)) return port;
  throw new Error("no free port in 4100-4199");
}

function runBuild() {
  const result = spawnSync(process.execPath, [path.join(ROOT, "node_modules", "next", "dist", "bin", "next"), "build"], {
    cwd: ROOT,
    env: { ...process.env, NODE_ENV: "production" },
    stdio: "inherit",
  });
  if (result.status !== 0) throw new Error("next build failed");
}

export class Harness {
  anthropic = new FakeAnthropic();
  freepik = new FakeFreepik();
  ghl = new FakeGhl();
  tripwire = new Tripwire();
  baseUrl = "";
  storageDir = "";
  serverLog: string[] = [];
  users: TestUser[] = [];
  private server: ChildProcess | null = null;
  private tmpRoot = "";

  async start() {
    await Promise.all([this.anthropic.start(), this.freepik.start(), this.ghl.start(), this.tripwire.start()]);
    this.tmpRoot = path.join(os.tmpdir(), `pushpm-e2e-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`);
    this.storageDir = path.join(this.tmpRoot, "storage");
    mkdirSync(this.storageDir, { recursive: true });
    await withStartupLock(async () => {
      if (buildIsStale()) runBuild();
      await this.spawnServer();
    });
    return this;
  }

  private serverEnv(port: number) {
    return {
      ...process.env,
      NODE_ENV: "production",
      PORT: String(port),
      HOSTNAME: "127.0.0.1",
      ANTHROPIC_API_KEY: "fake",
      ANTHROPIC_API_BASE_URL: this.anthropic.url,
      FREEPIK_API_KEY: "fake",
      FREEPIK_API_BASE_URL: this.freepik.url,
      GHL_API_BASE_URL: this.ghl.url,
      GHL_API_KEY: "",
      GHL_LOCATION_ID: "",
      GHL_USER_ID: "",
      GHL_DEFAULT_PERSONA_ID: "",
      CAPTION_PROVIDER: "anthropic",
      IMAGE_PROVIDER: "freepik",
      STORAGE_DIR: this.storageDir,
      NODE_USE_ENV_PROXY: "1",
      HTTP_PROXY: this.tripwire.url,
      HTTPS_PROXY: this.tripwire.url,
      http_proxy: this.tripwire.url,
      https_proxy: this.tripwire.url,
      NO_PROXY: "127.0.0.1,localhost",
      no_proxy: "127.0.0.1,localhost",
      ALLOW_REGISTRATION: "",
      POST_DELAY_MINUTES: "",
    } as NodeJS.ProcessEnv;
  }

  private async spawnServer() {
    const port = await pickPort();
    this.baseUrl = `http://127.0.0.1:${port}`;
    const nextBin = path.join(ROOT, "node_modules", "next", "dist", "bin", "next");
    // `next start` directly: `npm start` would run prisma migrate deploy against the shared database.
    this.server = spawn(process.execPath, [nextBin, "start", "-p", String(port), "-H", "127.0.0.1"], {
      cwd: ROOT,
      env: this.serverEnv(port),
      stdio: ["ignore", "pipe", "pipe"],
    });
    const capture = (chunk: Buffer) => this.serverLog.push(...chunk.toString("utf8").split("\n").filter(Boolean));
    this.server.stdout?.on("data", capture);
    this.server.stderr?.on("data", capture);
    for (let i = 0; i < 120; i++) {
      if (this.server.exitCode !== null) throw new Error(`next start exited early:\n${this.serverLog.join("\n")}`);
      const ok = await fetch(`${this.baseUrl}/api/health`).then((r) => r.ok, () => false);
      if (ok) return;
      await sleep(500);
    }
    throw new Error(`server did not become healthy:\n${this.serverLog.join("\n")}`);
  }

  client() {
    return new Client(this.baseUrl);
  }

  async newUser(label = "user"): Promise<TestUser> {
    const email = `e2e-${label}-${Math.random().toString(36).slice(2, 10)}@example.com`;
    const password = "e2e-Password-123";
    const client = this.client();
    const res = await client.post("/api/auth/register", { name: `E2E ${label}`, email, password });
    if (res.status !== 200) throw new Error(`register failed: ${res.status} ${res.text}`);
    const user = { id: res.json().id as string, email, password, name: `E2E ${label}`, client };
    this.users.push(user);
    return user;
  }

  async newPersona(user: TestUser, kind: CompanyKind): Promise<TestPersona> {
    const suffix = Math.random().toString(36).slice(2, 6);
    const res = await user.client.post("/api/personas", personaPayload(kind, suffix));
    if (res.status !== 201) throw new Error(`persona create failed: ${res.status} ${res.text}`);
    const persona = { id: res.json().id as string, name: res.json().name as string, kind };
    await this.applySettings(persona);
    return persona;
  }

  // The optometry firm is configured by the real seed script, the bakery by its own settings.
  private async applySettings(persona: TestPersona) {
    if (persona.kind === "bakery") {
      await prisma.postingSettings.upsert({
        where: { personaId: persona.id },
        create: { personaId: persona.id, ...BAKERY_SETTINGS },
        update: BAKERY_SETTINGS,
      });
      return;
    }
    // Re-use whatever loader runs this process (tsx, from npx) so the script resolves the @/ alias too.
    const loader = process.execArgv.filter((arg) => !arg.startsWith("--test"));
    const result = spawnSync(process.execPath, [...loader, "scripts/seed-optiopto-settings.ts"], {
      cwd: ROOT,
      env: { ...process.env, SEED_PERSONA_ID: persona.id },
      encoding: "utf8",
    });
    if (result.status !== 0) throw new Error(`seed script failed: ${result.stderr || result.stdout}`);
  }

  async credits(userId: string) {
    return (await prisma.user.findUniqueOrThrow({ where: { id: userId }, select: { credits: true } })).credits;
  }

  setCredits(userId: string, credits: number) {
    return prisma.user.update({ where: { id: userId }, data: { credits } });
  }

  resetFakes() {
    this.anthropic.reset();
    this.freepik.reset();
    this.ghl.reset();
  }

  externalAttempts() {
    return this.tripwire.attempts;
  }

  async stop() {
    const emails = this.users.map((u) => u.email);
    if (emails.length) await prisma.user.deleteMany({ where: { email: { in: emails } } }).catch(() => undefined);
    if (this.server?.pid && this.server.exitCode === null) {
      if (process.platform === "win32") spawnSync("taskkill", ["/pid", String(this.server.pid), "/T", "/F"]);
      else this.server.kill("SIGKILL");
    }
    await Promise.all([this.anthropic.stop(), this.freepik.stop(), this.ghl.stop(), this.tripwire.stop()]).catch(() => undefined);
    if (this.tmpRoot) rmSync(this.tmpRoot, { recursive: true, force: true });
    await prisma.$disconnect().catch(() => undefined);
  }
}

export async function startHarness() {
  const harness = new Harness();
  try {
    return await harness.start();
  } catch (err) {
    await harness.stop();
    throw err;
  }
}

export function writeOutsideStorage(harness: Harness, relative: string, content: Buffer | string) {
  const target = path.join(path.dirname(harness.storageDir), relative);
  mkdirSync(path.dirname(target), { recursive: true });
  writeFileSync(target, content);
  return target;
}

export type { Loose };
