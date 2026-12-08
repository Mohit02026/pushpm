import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { SignJWT } from "jose";
import { startHarness, prisma, writeOutsideStorage, type Harness, type TestPersona, type TestUser } from "./harness";
import { imageForm } from "./client";
import { assertNothingLeftTheMachine, makePost, uploadImage } from "./helpers";
import { randomPng } from "./fakes/png";
import { listen } from "./fakes/util";
import {
  API_KEY_ROUTES,
  PUBLIC_ROUTES,
  apiRoutes,
  fill,
  fixtureFor,
  pagePatterns,
  type Ids,
} from "./routes";

let h: Harness;
let a: TestUser;
let b: TestUser;
let pa: TestPersona;
let pb: TestPersona;
const idsOfA: Ids = {};
let aPostId = "";
let aMediaId = "";

before(async () => {
  h = await startHarness();
  a = await h.newUser("owner-a");
  b = await h.newUser("owner-b");
  pa = await h.newPersona(a, "optometry");
  pb = await h.newPersona(b, "bakery");
  idsOfA.id = pa.id;
  const post = await makePost(pa.id, { hook: "A private hook zerivo", platform: "facebook" });
  aPostId = idsOfA.postId = post.id;
  const media = await uploadImage(a, pa.id, await randomPng());
  aMediaId = media.id;
  idsOfA.eventId = (await prisma.calendarEvent.create({ data: { personaId: pa.id, title: "A secret launch", date: new Date() } })).id;
  idsOfA.sourceId = (
    await prisma.contentSource.create({ data: { personaId: pa.id, url: "https://a.example/", domain: "a.example", title: "A source", summary: "s" } })
  ).id;
  idsOfA.editionId = (await prisma.newsEdition.create({ data: { personaId: pa.id, items: [], itemCount: 0, durationMs: 1 } })).id;
  idsOfA.entryId = (
    await prisma.imageFingerprint.create({ data: { personaId: pa.id, source: "posted", hash: "0123456789abcdef", usedAt: new Date(), caption: "secret caption of A" } })
  ).id;
});

after(async () => {
  await h?.stop();
});

describe("route inventory", () => {
  it("derives the route list from the filesystem and documents the public ones", () => {
    const routes = apiRoutes();
    assert.ok(routes.length >= 35, `expected at least 35 route files, found ${routes.length}`);
    for (const route of routes) assert.ok(route.methods.length > 0, `${route.pattern} exports no HTTP method`);
    for (const pattern of Object.keys(PUBLIC_ROUTES)) {
      assert.ok(routes.some((r) => r.pattern === pattern), `declared public route ${pattern} no longer exists`);
    }
  });
});

describe("unauthenticated access", () => {
  it("every non-public route and method answers 401 without a session", async () => {
    const anon = h.client();
    const failures: string[] = [];
    let checked = 0;
    for (const route of apiRoutes()) {
      if (route.pattern in PUBLIC_ROUTES || API_KEY_ROUTES(route.pattern)) continue;
      for (const method of route.methods) {
        const fixture = fixtureFor(route.pattern, method) ?? {};
        const url = fill(route.pattern, idsOfA);
        const res = fixture.form
          ? await anon.postForm(url, fixture.form(), method)
          : await anon.request(method, url, fixture.json === undefined ? {} : { json: fixture.json });
        checked++;
        if (res.status !== 401) failures.push(`${method} ${route.pattern} -> ${res.status}`);
      }
    }
    assert.ok(checked >= 40, `only ${checked} route/method pairs were checked`);
    assert.deepEqual(failures, [], "routes that are reachable without a session");
  });

  it("a garbage, wrongly signed, unsigned or expired session cookie is rejected", async () => {
    const wrong = await new SignJWT({ userId: a.id, email: a.email })
      .setProtectedHeader({ alg: "HS256" })
      .setExpirationTime("1h")
      .sign(new TextEncoder().encode("not-the-real-secret-not-the-real-secret"));
    const unsigned = `${Buffer.from('{"alg":"none"}').toString("base64url")}.${Buffer.from(JSON.stringify({ userId: a.id, email: a.email })).toString("base64url")}.`;
    const expired = await new SignJWT({ userId: a.id, email: a.email })
      .setProtectedHeader({ alg: "HS256" })
      .setExpirationTime(Math.floor(Date.now() / 1000) - 60)
      .sign(new TextEncoder().encode(process.env.JWT_SECRET as string));
    for (const [name, token] of [["garbage", "abc.def.ghi"], ["wrong secret", wrong], ["alg none", unsigned], ["expired", expired]]) {
      const client = h.client();
      client.setCookie("session", token);
      const res = await client.get(`/api/personas/${pa.id}`);
      assert.equal(res.status, 401, `${name} token: ${res.status} ${res.text.slice(0, 100)}`);
      const page = await client.get(`/dashboard/persona/${pa.id}/social-posts`);
      assert.ok([307, 308].includes(page.status) && /\/login/.test(page.location ?? ""), `${name} token on a page: ${page.status}`);
    }
  });

  it("the public API needs a valid persona API key", async () => {
    const anon = h.client();
    for (const route of apiRoutes().filter((r) => API_KEY_ROUTES(r.pattern))) {
      assert.equal((await anon.get(route.pattern)).status, 401, `${route.pattern} without a key`);
      const bad = await anon.get(route.pattern, { headers: { authorization: "Bearer pp_notarealkey" } });
      assert.equal(bad.status, 401, `${route.pattern} with a bad key`);
    }
  });

  it("every dashboard page redirects to /login without a session", async () => {
    const anon = h.client();
    const failures: string[] = [];
    for (const pattern of pagePatterns()) {
      const res = await anon.get(fill(pattern, idsOfA));
      if (![307, 308].includes(res.status) || !/\/login/.test(res.location ?? "")) failures.push(`${pattern} -> ${res.status} ${res.location ?? ""}`);
    }
    assert.deepEqual(failures, []);
  });

  it("the session cookie is httpOnly, SameSite and Secure, and logout clears it", async () => {
    const user = await h.newUser("cookie");
    const login = await user.client.post("/api/auth/login", { email: user.email, password: user.password });
    const cookie = login.headers.getSetCookie().find((c) => c.startsWith("session="));
    assert.ok(cookie, "no session cookie on login");
    assert.match(cookie, /HttpOnly/i);
    assert.match(cookie, /SameSite=lax/i);
    assert.match(cookie, /Secure/i);
    await user.client.post("/api/auth/logout");
    assert.equal((await user.client.get("/api/personas")).status, 401);
  });
});

describe("cross-user isolation on every persona-scoped route", () => {
  it("user B gets 404 and no data for user A's persona on every route and method", async () => {
    const creditsBefore = await h.credits(b.id);
    const llmBefore = h.anthropic.count();
    const polls = h.freepik.starts.length;
    const failures: string[] = [];
    let checked = 0;
    for (const route of apiRoutes().filter((r) => r.pattern.startsWith("/api/personas/[id]"))) {
      for (const method of route.methods) {
        const fixture = fixtureFor(route.pattern, method);
        if (!fixture) {
          failures.push(`${method} ${route.pattern}: no request fixture, add one in tests/e2e/routes.ts`);
          continue;
        }
        const url = fill(route.pattern, idsOfA);
        const res = fixture.form
          ? await b.client.postForm(url, fixture.form(), method)
          : await b.client.request(method, url, fixture.json === undefined ? {} : { json: fixture.json });
        checked++;
        const leaked = [pa.name, aPostId, aMediaId, "secret caption of A", "A secret launch", "A private hook"].filter((s) => res.text.includes(s));
        if (res.status !== 404 || leaked.length) failures.push(`${method} ${route.pattern} -> ${res.status}${leaked.length ? ` leaked ${leaked}` : ""} ${res.text.slice(0, 80)}`);
      }
    }
    assert.ok(checked >= 30, `only ${checked} route/method pairs were checked`);
    assert.deepEqual(failures, []);
    assert.equal(await h.credits(b.id), creditsBefore, "B was charged for requests on A's persona");
    assert.equal(h.anthropic.count(), llmBefore, "a request on A's persona reached the LLM");
    assert.equal(h.freepik.starts.length, polls, "a request on A's persona reached the image provider");
  });

  it("A's data is intact after B's attempts", async () => {
    assert.ok(await prisma.persona.findUnique({ where: { id: pa.id } }));
    assert.equal((await prisma.persona.findUniqueOrThrow({ where: { id: pa.id } })).name, pa.name);
    assert.ok(await prisma.socialPost.findUnique({ where: { id: aPostId } }));
    assert.ok(await prisma.calendarEvent.findUnique({ where: { id: idsOfA.eventId } }));
    assert.ok(await prisma.contentSource.findUnique({ where: { id: idsOfA.sourceId } }));
    assert.equal(await prisma.socialConnection.count({ where: { personaId: pa.id } }), 0);
    assert.equal(await prisma.subscription.count({ where: { personaId: pa.id } }), 0);
  });

  it("through B's own persona, A's post, media, event, source, edition and entry ids are not reachable", async () => {
    const ownPost = await makePost(pb.id);
    const base = `/api/personas/${pb.id}`;
    const attempts: [string, string, unknown?][] = [
      ["PATCH", `${base}/social-posts/${aPostId}`, { json: { hook: "Hijacked" } }],
      ["DELETE", `${base}/social-posts/${aPostId}`],
      ["POST", `${base}/social-posts/${aPostId}/publish`, { json: {} }],
      ["POST", `${base}/social-posts/${aPostId}/reschedule`, { json: { scheduledAt: "2027-01-10T09:00" } }],
      ["PATCH", `${base}/social-posts/${aPostId}/media`, { json: { mediaAssetId: null } }],
      ["PATCH", `${base}/social-posts/${ownPost.id}/media`, { json: { mediaAssetId: aMediaId } }],
      ["POST", `${base}/social-posts`, { json: { platform: "facebook", mediaAssetId: aMediaId } }],
      ["DELETE", `${base}/calendar-events/${idsOfA.eventId}`],
      ["DELETE", `${base}/sources/${idsOfA.sourceId}`],
      ["POST", `${base}/sources/${idsOfA.sourceId}/scrape`],
      ["GET", `${base}/news/${idsOfA.editionId}`],
      ["DELETE", `${base}/used-media/${idsOfA.entryId}`],
    ];
    const failures: string[] = [];
    for (const [method, url, opts] of attempts) {
      const res = await b.client.request(method, url, (opts as { json?: unknown }) ?? {});
      if (res.status !== 404) failures.push(`${method} ${url.replace(base, "")} -> ${res.status} ${res.text.slice(0, 80)}`);
      if (res.text.includes("A private hook") || res.text.includes("secret caption")) failures.push(`${method} ${url} leaked data`);
    }
    assert.deepEqual(failures, []);
    const post = await prisma.socialPost.findUniqueOrThrow({ where: { id: aPostId } });
    assert.equal(post.hook, "A private hook zerivo");
    assert.equal((await prisma.socialPost.findUniqueOrThrow({ where: { id: ownPost.id } })).mediaUrl, null, "B attached A's media to B's post");
    assert.ok(await prisma.imageFingerprint.findUnique({ where: { id: idsOfA.entryId } }));
    assert.ok(await prisma.calendarEvent.findUnique({ where: { id: idsOfA.eventId } }));
    assert.ok(await prisma.contentSource.findUnique({ where: { id: idsOfA.sourceId } }));
  });

  it("A cannot see B's persona in the list endpoint", async () => {
    const list = (await a.client.get("/api/personas")).json() as { id: string }[];
    assert.ok(list.every((p) => p.id !== pb.id));
    const mine = (await b.client.get("/api/personas")).json() as { id: string }[];
    assert.deepEqual(mine.map((p) => p.id), [pb.id]);
  });
});

describe("/api/files", () => {
  it("path traversal attempts never return files outside the storage root", async () => {
    const secret = `top-secret-${Math.random()}`;
    writeOutsideStorage(h, "outside.png", Buffer.from(secret));
    writeOutsideStorage(h, "storage-evil/sibling.png", Buffer.from(secret));
    const anon = h.client();
    const attempts = [
      "/api/files/..%2foutside.png",
      "/api/files/..%2f..%2foutside.png",
      "/api/files/%2e%2e%2foutside.png",
      "/api/files/%2e%2e/outside.png",
      "/api/files/..%5coutside.png",
      "/api/files/..%5c..%5coutside.png",
      "/api/files/uploads/..%2f..%2foutside.png",
      "/api/files/..%2fstorage-evil%2fsibling.png",
      "/api/files/%252e%252e%252foutside.png",
      "/api/files/..%252foutside.png",
      "/api/files/C:%5cWindows%5cwin.png",
      "/api/files/%2fetc%2fpasswd.png",
      "/api/files/..%2f..%2f..%2f..%2f.env.png",
      "/api/files/..%2f..%2fpackage.json.png",
      "/api/files/....%2f%2foutside.png",
      "/api/files/%00..%2foutside.png",
    ];
    const leaks: string[] = [];
    for (const attempt of attempts) {
      const res = await anon.get(attempt);
      if (res.status === 200 || res.text.includes(secret) || /DATABASE_URL|JWT_SECRET/.test(res.text)) leaks.push(`${attempt} -> ${res.status}`);
      assert.ok(res.status < 500, `${attempt} -> ${res.status}`);
    }
    assert.deepEqual(leaks, []);
  });

  it("non-image extensions and missing files answer 404 with no detail", async () => {
    const anon = h.client();
    for (const path of ["/api/files/uploads/x.txt", "/api/files/nope.png", "/api/files/", "/api/files/uploads/%00.png"]) {
      const res = await anon.get(path);
      assert.ok([404, 400, 308].includes(res.status), `${path} -> ${res.status}`);
      assert.ok(res.text.length < 100);
    }
  });

  it("FINDING: files of one user are served to anyone who has the URL, without a session", async () => {
    const asset = await prisma.mediaAsset.findUniqueOrThrow({ where: { id: aMediaId } });
    const anon = h.client();
    const res = await anon.get(asset.url);
    assert.equal(res.status, 200, "unauthenticated read of another user's upload");
    assert.equal(res.headers.get("x-content-type-options"), "nosniff");
    assert.match(res.headers.get("content-security-policy") ?? "", /sandbox/);
    const other = await b.client.get(asset.url);
    assert.equal(other.status, 200);
    // By design (external publishers fetch by URL); the exposure rests on unguessable UUID names.
    assert.match(asset.url, /\/[0-9a-f-]{36}\.png$/, "file names must stay unguessable");
  });
});

describe("secrets and server-side fetches", () => {
  it("a connected GoHighLevel token is stored encrypted and never returned", async () => {
    const token = "good-token-secrets-check-123456";
    const res = await b.client.post(`/api/personas/${pb.id}/social-connections/ghl`, { platform: "facebook", locationId: "locSecret1", token });
    assert.equal(res.status, 201, res.text);
    const stored = await prisma.ghlIntegration.findUniqueOrThrow({ where: { personaId: pb.id } });
    assert.notEqual(stored.encryptedToken, token);
    assert.ok(!stored.encryptedToken.includes(token));
    const everything = [res.text, (await b.client.get(`/api/personas/${pb.id}/social-connections`)).text, (await b.client.get(`/api/personas/${pb.id}`)).text];
    for (const text of everything) assert.ok(!text.includes(token), "token appeared in an API response");
    assert.ok(h.ghl.of("accounts", "locSecret1").length >= 1, "the fake GoHighLevel was not reached");
  });

  it("FINDING (SSRF): adding a content source makes the server fetch any URL, including loopback", async () => {
    let hits = 0;
    const internal = await listen((_req, res) => {
      hits++;
      res.writeHead(200, { "Content-Type": "text/html" });
      res.end("<html><title>INTERNAL-ADMIN-PANEL</title><meta name=\"description\" content=\"cloud metadata here\"></html>");
    });
    try {
      const res = await b.client.post(`/api/personas/${pb.id}/sources`, { url: `${internal.url}/latest/meta-data` });
      assert.equal(hits, 0, `the server fetched a loopback URL (${hits} hit) and stored its content: ${res.text.slice(0, 160)}`);
    } finally {
      await internal.close();
    }
  });

  it("FINDING: /api/open endpoints cap the page size", async () => {
    const key = (await a.client.post(`/api/personas/${pa.id}/api-key`)).json().rawKey as string;
    const res = await h.client().get("/api/open/posts?limit=100000000", { headers: { authorization: `Bearer ${key}` } });
    assert.equal(res.status, 200);
    assert.ok((res.json().meta?.limit ?? 0) <= 100, `limit is passed to the database unbounded: ${JSON.stringify(res.json().meta)}`);
  });
});

describe("mock billing endpoints", () => {
  it("FINDING: credits cannot be minted for free by an authenticated user (documented Phase 10 mock)", async () => {
    const user = await h.newUser("mint");
    const before = await h.credits(user.id);
    await user.client.post("/api/credits/add");
    await user.client.post("/api/credits/add");
    const persona = await h.newPersona(user, "bakery");
    await user.client.post(`/api/personas/${persona.id}/subscription`, { plan: "premium" });
    await user.client.post(`/api/personas/${persona.id}/subscription`, { plan: "premium" });
    assert.equal(await h.credits(user.id), before, "credits were granted without any payment");
  });
});

describe("hygiene", () => {
  it("unauthenticated registration input is validated and duplicates are refused", async () => {
    const anon = h.client();
    assert.equal((await anon.post("/api/auth/register", { name: "x", email: "bad", password: "12345678" })).status, 400);
    assert.equal((await anon.post("/api/auth/register", { name: "x", email: "e2e-short@example.com", password: "short" })).status, 400);
    assert.equal((await anon.post("/api/auth/register", { name: "x", email: a.email, password: "e2e-Password-123" })).status, 409);
    assert.equal((await anon.post("/api/auth/login", { email: a.email, password: "wrong-password" })).status, 401);
    const missing = await anon.post("/api/auth/login", { email: "e2e-nobody@example.com", password: "wrong-password" });
    const wrong = await anon.post("/api/auth/login", { email: a.email, password: "wrong-password" });
    assert.equal(missing.text, wrong.text, "login errors differ between unknown user and wrong password");
  });

  it("an upload form of A's own is still scoped (smoke) and nothing left the machine", async () => {
    const res = await a.client.postForm(`/api/personas/${pa.id}/used-media/check`, imageForm(await randomPng(), "c.png", "image/png"));
    assert.equal(res.status, 200);
    assertNothingLeftTheMachine(h);
  });
});
