import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { startHarness, prisma, type Harness, type TestPersona, type TestUser } from "./harness";
import { imageForm, type ApiResponse } from "./client";
import { assertGenericError, assertNothingLeftTheMachine, makePost, uploadImage } from "./helpers";
import { fullSettingsBody } from "./fixtures";
import { paddedPng, randomPng } from "./fakes/png";

let h: Harness;
let u: TestUser;
let p: TestPersona;
let postId = "";
let base = "";

before(async () => {
  h = await startHarness();
  u = await h.newUser("validation");
  p = await h.newPersona(u, "bakery");
  base = `/api/personas/${p.id}`;
  postId = (await makePost(p.id)).id;
});

after(async () => {
  await h?.stop();
});

type Case = { name: string; send: () => Promise<ApiResponse>; allowed?: number[] };

const long = (n: number) => "a".repeat(n);

async function run(cases: Case[]) {
  const failures: string[] = [];
  for (const c of cases) {
    try {
      const res = await c.send();
      assertGenericError(res, c.allowed ?? [400, 422], c.name);
    } catch (err) {
      failures.push((err as Error).message);
    }
  }
  assert.deepEqual(failures, []);
}

const jsonCases = (method: string, url: () => string, name: string, bodies: [string, unknown][]): Case[] =>
  bodies.map(([label, body]) => ({
    name: `${name}: ${label}`,
    send: () => u.client.request(method, url(), { json: body }),
  }));

const rawCases = (method: string, url: () => string, name: string): Case[] => [
  { name: `${name}: invalid JSON`, send: () => u.client.request(method, url(), { body: "{not json", headers: { "content-type": "application/json" } }) },
  { name: `${name}: truncated JSON`, send: () => u.client.request(method, url(), { body: '{"a":', headers: { "content-type": "application/json" } }) },
  { name: `${name}: null body`, send: () => u.client.request(method, url(), { body: "null", headers: { "content-type": "application/json" } }) },
  { name: `${name}: array body`, send: () => u.client.request(method, url(), { body: "[]", headers: { "content-type": "application/json" } }) },
  { name: `${name}: string body`, send: () => u.client.request(method, url(), { body: '"text"', headers: { "content-type": "application/json" } }) },
];

describe("posting settings PUT", () => {
  const valid = fullSettingsBody();
  const bad: [string, unknown][] = [
    ["empty object", {}],
    ["extra key", { ...valid, isAdmin: true }],
    ["extra nested key in a slot", { ...valid, slots: [{ day: 1, time: "09:00", platform: "instagram", x: 1 }] }],
    ["timezone as number", { ...valid, timezone: 5 }],
    ["unknown timezone", { ...valid, timezone: "Mars/Olympus" }],
    ["booleans as strings", { ...valid, allowCallToAction: "true" }],
    ["brandRules too long", { ...valid, brandRules: long(3001) }],
    ["bannedWords too long", { ...valid, bannedWords: long(501) }],
    ["2 MB string", { ...valid, brandContext: long(2_000_000) }],
    ["hashtags not an array", { ...valid, alwaysHashtags: "a,b" }],
    ["hashtag with hyphen", { ...valid, alwaysHashtags: ["bad-tag"] }],
    ["11 hashtags", { ...valid, alwaysHashtags: Array.from({ length: 11 }, (_, i) => `t${i}`) }],
    ["slot time 24:00", { ...valid, slots: [{ day: 1, time: "24:00", platform: "instagram" }] }],
    ["slot day 7", { ...valid, slots: [{ day: 7, time: "09:00", platform: "instagram" }] }],
    ["slot platform twitter", { ...valid, slots: [{ day: 1, time: "09:00", platform: "twitter" }] }],
    ["15 slots", { ...valid, slots: Array.from({ length: 15 }, (_, i) => ({ day: i % 7, time: `0${i % 10}:00`, platform: "facebook" })) }],
    ["palette colour not hex", { ...valid, palette: [{ color: "red", weight: 0.5 }] }],
    ["palette weight 0", { ...valid, palette: [{ color: "#112233", weight: 0 }] }],
    ["spelling not allowed", { ...valid, spelling: "klingon" }],
    ["__proto__ key", JSON.parse('{"__proto__": {"admin": true}, "timezone": "UTC"}')],
  ];
  it("rejects bad bodies with a short generic error", async () => {
    await run([...jsonCases("PUT", () => `${base}/posting-settings`, "posting-settings", bad), ...rawCases("PUT", () => `${base}/posting-settings`, "posting-settings")]);
    const stored = await prisma.postingSettings.findUniqueOrThrow({ where: { personaId: p.id } });
    assert.equal(stored.timezone, "America/Chicago", "a rejected request changed the saved settings");
  });
});

describe("social image POST", () => {
  const url = () => `${base}/media/social-image`;
  const ok = { platform: "instagram", topic: "A loaf of bread on a wooden table" };
  it("rejects bad bodies without calling the LLM or charging credits", async () => {
    const credits = await h.credits(u.id);
    await run([
      ...jsonCases("POST", url, "social-image", [
        ["empty object", {}],
        ["extra key", { ...ok, userId: "x" }],
        ["platform twitter", { ...ok, platform: "twitter" }],
        ["platform number", { ...ok, platform: 1 }],
        ["topic too short", { ...ok, topic: "short" }],
        ["topic too long", { ...ok, topic: long(1501) }],
        ["topic as array", { ...ok, topic: ["a", "b"] }],
      ]),
      ...rawCases("POST", url, "social-image"),
    ]);
    assert.equal(h.anthropic.count(), 0);
    assert.equal(h.freepik.starts.length, 0);
    assert.equal(await h.credits(u.id), credits);
  });
});

describe("social post generate POST", () => {
  const url = () => `${base}/social-posts`;
  it("rejects bad bodies without calling the LLM or charging credits", async () => {
    const credits = await h.credits(u.id);
    await run([
      ...jsonCases("POST", url, "generate", [
        ["extra key", { platform: "facebook", credits: 100 }],
        ["unknown platform", { platform: "tiktok" }],
        ["theme too short", { platform: "facebook", theme: "abcd" }],
        ["theme too long", { platform: "facebook", theme: long(301) }],
        ["mediaAssetId too long", { platform: "facebook", mediaAssetId: long(65) }],
        ["mediaAssetId number", { platform: "facebook", mediaAssetId: 5 }],
        ["platform array", { platform: ["facebook"] }],
      ]),
      { name: "generate: wrong JSON shape (array)", send: () => u.client.request("POST", url(), { body: "[]", headers: { "content-type": "application/json" } }) },
      { name: "generate: wrong JSON shape (string)", send: () => u.client.request("POST", url(), { body: '"x"', headers: { "content-type": "application/json" } }) },
    ]);
    assert.equal(h.anthropic.count(), 0);
    assert.equal(await h.credits(u.id), credits);
  });

  it("malformed JSON is a 400, not a request to generate a post for every platform", async () => {
    const credits = await h.credits(u.id);
    const res = await u.client.request("POST", url(), { body: "{broken", headers: { "content-type": "application/json" } });
    const posts = await prisma.socialPost.count({ where: { personaId: p.id } });
    assert.equal(res.status, 400, `got ${res.status}; ${posts - 1} posts exist and ${credits - (await h.credits(u.id))} credits were charged`);
    assert.equal(await h.credits(u.id), credits);
  });
});

describe("social post PATCH / publish / reschedule / sync", () => {
  const patch = () => `${base}/social-posts/${postId}`;
  const publish = () => `${base}/social-posts/${postId}/publish`;
  const reschedule = () => `${base}/social-posts/${postId}/reschedule`;

  it("PATCH rejects bad bodies", async () => {
    await run([
      ...jsonCases("PATCH", patch, "patch", [
        ["empty object", {}],
        ["extra key", { hook: "ok hook", status: "published" }],
        ["status only", { status: "published" }],
        ["hook empty", { hook: "" }],
        ["hook whitespace", { hook: "   " }],
        ["hook too long", { hook: long(501) }],
        ["body too long", { body: long(5001) }],
        ["hook number", { hook: 5 }],
        ["hashtags not array", { hashtags: "a" }],
        ["16 hashtags", { hashtags: Array.from({ length: 16 }, (_, i) => `t${i}`) }],
        ["hashtag with space", { hashtags: ["bad tag"] }],
        ["hashtag 41 chars", { hashtags: [long(41)] }],
        ["persona id smuggled", { hook: "ok", personaId: "other" }],
      ]),
      ...rawCases("PATCH", patch, "patch"),
    ]);
    const post = await prisma.socialPost.findUniqueOrThrow({ where: { id: postId } });
    assert.equal(post.status, "pending");
  });

  it("publish rejects bad bodies", async () => {
    await run([
      ...jsonCases("POST", publish, "publish", [
        ["extra key", { scheduledAt: "2027-01-10T09:00", status: "published" }],
        ["date with seconds and zone", { scheduledAt: "2027-01-10T09:00:00Z" }],
        ["date as number", { scheduledAt: 1767225600 }],
        ["allowSimilar string", { allowSimilar: "yes" }],
        ["array", []],
      ]),
      { name: "publish: invalid JSON", send: () => u.client.request("POST", publish(), { body: "{x", headers: { "content-type": "application/json" } }) },
    ]);
  });

  it("reschedule rejects bad bodies", async () => {
    await run([
      ...jsonCases("POST", reschedule, "reschedule", [
        ["missing scheduledAt", {}],
        ["extra key", { scheduledAt: "2027-01-10T09:00", x: 1 }],
        ["malformed date", { scheduledAt: "tomorrow" }],
        ["date as object", { scheduledAt: { a: 1 } }],
      ]),
      ...rawCases("POST", reschedule, "reschedule"),
    ]);
  });

  it("sync without a connected GoHighLevel is a clean error", async () => {
    const res = await u.client.post(`${base}/social-posts/sync`);
    assertGenericError(res, [409, 502, 422], "sync without connection");
    assert.equal(h.ghl.requests.length, 0);
  });

  it("attach media rejects bad bodies", async () => {
    await run([
      ...jsonCases("PATCH", () => `${base}/social-posts/${postId}/media`, "attach", [
        ["missing id", {}],
        ["extra key", { mediaAssetId: null, url: "http://evil" }],
        ["id as number", { mediaAssetId: 7 }],
        ["id too long", { mediaAssetId: long(65) }],
      ]),
    ]);
  });
});

describe("other JSON endpoints", () => {
  it("calendar events, sources, connections, subscription and persona reject bad input", async () => {
    await run([
      ...jsonCases("POST", () => `${base}/calendar-events`, "calendar", [
        ["missing date", { title: "x" }],
        ["unparseable date", { title: "x", date: "not a date" }],
        ["title too long", { title: long(201), date: "2027-01-01" }],
      ]),
      ...jsonCases("POST", () => `${base}/sources`, "sources", [
        ["not a url", { url: "nope" }],
        ["missing url", {}],
      ]),
      ...jsonCases("POST", () => `${base}/social-connections`, "connections", [
        ["unknown platform", { platform: "tiktok", handle: "x" }],
        ["handle too long", { platform: "twitter", handle: long(51) }],
        ["ghl platform via mock route", { platform: "facebook", handle: "x" }],
      ]),
      ...jsonCases("POST", () => `${base}/social-connections/ghl`, "ghl connect", [
        ["extra key", { platform: "facebook", locationId: "abc", token: "t", admin: 1 }],
        ["location id with symbols", { platform: "facebook", locationId: "a/../b", token: "t" }],
        ["token without location", { platform: "facebook", token: "t" }],
        ["token too long", { platform: "facebook", locationId: "abc", token: long(501) }],
        ["unknown platform", { platform: "twitter", locationId: "abc", token: "t" }],
      ]),
      ...jsonCases("POST", () => `${base}/subscription`, "subscription", [["unknown plan", { plan: "free-forever" }]]),
      ...jsonCases("PUT", () => base, "persona", [
        ["empty", {}],
        ["bad tone", { name: "x", description: "d", contextSummary: "c", userProfile: "u", preferredTone: "angry", detailLevel: "balanced", formalityLevel: "casual", contentComplexity: "beginner" }],
      ]),
      ...jsonCases("POST", () => "/api/personas", "persona create", [["empty", {}]]),
    ]);
    assert.equal(h.ghl.requests.length, 0, "validation failures must not reach GoHighLevel");
  });
});

describe("content types", () => {
  it("FINDING: JSON endpoints reject non-JSON content types (they parse the body regardless)", async () => {
    const accepted: string[] = [];
    const targets: [string, string, unknown][] = [
      ["PUT", `${base}/posting-settings`, fullSettingsBody()],
      ["PATCH", `${base}/social-posts/${postId}`, { hook: "Content type probe" }],
      ["POST", `${base}/calendar-events`, { title: "x", date: "2027-01-01" }],
      ["POST", `${base}/social-connections`, { platform: "twitter", handle: "probe" }],
      ["POST", `${base}/social-posts/${postId}/publish`, {}],
      ["POST", `${base}/social-posts/${postId}/reschedule`, { scheduledAt: "2027-01-10T09:00" }],
    ];
    for (const [method, url, body] of targets) {
      for (const type of ["text/plain", "application/x-www-form-urlencoded"]) {
        const res = await u.client.request(method, url, { body: JSON.stringify(body), headers: { "content-type": type } });
        if (![400, 415, 422].includes(res.status)) accepted.push(`${method} ${url.replace(base, "")} as ${type} -> ${res.status}`);
      }
    }
    assert.deepEqual(accepted, [], "these endpoints accept a JSON body sent as a simple cross-site form content type");
  });

  it("form endpoints answer 400, not 500, when sent JSON instead of multipart", async () => {
    const failures: string[] = [];
    for (const path of ["/media/upload", "/used-media", "/used-media/check"]) {
      const res = await u.client.post(`${base}${path}`, { file: "x" });
      if (![400, 415, 422].includes(res.status)) failures.push(`${path} -> ${res.status} ${res.text.slice(0, 80)}`);
      const raw = await u.client.request("POST", `${base}${path}`, { body: "not multipart", headers: { "content-type": "multipart/form-data; boundary=zzz" } });
      if (![400, 415, 422].includes(raw.status)) failures.push(`${path} (broken multipart) -> ${raw.status}`);
    }
    assert.deepEqual(failures, []);
  });
});

describe("media upload", () => {
  const url = () => `${base}/media/upload`;
  const send = async (data: Buffer, type: string, name = "f.png") => u.client.postForm(url(), imageForm(data, name, type));

  it("rejects missing, empty and wrong-type files", async () => {
    await run([
      { name: "no file field", send: () => u.client.postForm(url(), new FormData()) },
      { name: "file field is plain text", send: () => { const f = new FormData(); f.append("file", "just text"); return u.client.postForm(url(), f); } },
      { name: "svg", send: () => send(Buffer.from("<svg xmlns='http://www.w3.org/2000/svg'/>"), "image/svg+xml", "a.svg") },
      { name: "pdf", send: () => send(Buffer.from("%PDF-1.4"), "application/pdf", "a.pdf") },
      { name: "executable", send: () => send(Buffer.from("MZ"), "application/octet-stream", "a.exe") },
      { name: "empty png", send: () => send(Buffer.alloc(0), "image/png") },
    ]);
  });

  it("FINDING: bytes that are not an image are rejected even when the declared type says image/png", async () => {
    const res = await send(Buffer.from("this is not an image, it is a text file"), "image/png");
    assertGenericError(res, [400, 422], "text declared as png");
  });

  it("FINDING: a file that cannot be decoded as webp is a 400, not a 500", async () => {
    const res = await send(Buffer.from("not really webp"), "image/webp", "a.webp");
    assertGenericError(res, [400, 422], "garbage declared as webp");
  });

  it("accepts exactly 10 MB and rejects one byte more", async () => {
    const limit = 10 * 1024 * 1024;
    const exact = await send(await paddedPng(limit), "image/png");
    assert.equal(exact.status, 201, `exactly 10 MB: ${exact.status} ${exact.text.slice(0, 100)}`);
    const over = await send(await paddedPng(limit + 1), "image/png");
    assertGenericError(over, [400, 413, 422], "10 MB + 1 byte");
  });

  it("stores uploads under the persona with an unguessable name", async () => {
    const asset = await uploadImage(u, p.id, await randomPng());
    assert.match(asset.url, new RegExp(`^/api/files/uploads/${p.id}/[0-9a-f-]{36}\\.png$`));
  });
});

describe("used media form input", () => {
  const url = () => `${base}/used-media`;
  const form = async (fields: Record<string, string>, file = true) => {
    const f = file ? imageForm(await randomPng(), "x.png", "image/png", fields) : new FormData();
    if (!file) for (const [k, v] of Object.entries(fields)) f.append(k, v);
    return f;
  };
  it("rejects missing or invalid fields", async () => {
    const ok = { platform: "facebook", usedAt: "2026-01-01T00:00:00Z", caption: "x" };
    await run([
      { name: "no file", send: async () => u.client.postForm(url(), await form(ok, false)) },
      { name: "platform invalid", send: async () => u.client.postForm(url(), await form({ ...ok, platform: "tiktok" })) },
      { name: "platform missing", send: async () => u.client.postForm(url(), await form({ usedAt: ok.usedAt })) },
      { name: "usedAt invalid", send: async () => u.client.postForm(url(), await form({ ...ok, usedAt: "garbage" })) },
      { name: "caption too long", send: async () => u.client.postForm(url(), await form({ ...ok, caption: long(5001) })) },
      { name: "label too long", send: async () => u.client.postForm(url(), await form({ ...ok, label: long(121) })) },
      { name: "check with invalid platform", send: async () => u.client.postForm(`${url()}/check`, await form({ platform: "tiktok" })) },
    ]);
  });

  it("FINDING: a missing usedAt is rejected instead of silently becoming 1970-01-01", async () => {
    const res = await u.client.postForm(url(), await form({ platform: "facebook", caption: "no date given" }));
    assert.ok([400, 422].includes(res.status), `status ${res.status}: ${res.text.slice(0, 160)}`);
  });

  it("nothing left the machine", () => {
    assertNothingLeftTheMachine(h);
  });
});
