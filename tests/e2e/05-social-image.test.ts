import assert from "node:assert/strict";
import { readdirSync, existsSync } from "node:fs";
import path from "node:path";
import { after, before, beforeEach, describe, it } from "node:test";
import { startHarness, prisma, type Harness, type TestPersona, type TestUser } from "./harness";
import { imageForm } from "./client";
import { COMPANY_MARKERS } from "./fixtures";
import { assertNothingLeftTheMachine, setSettings } from "./helpers";
import { makeBrief, type Responder } from "./fakes/anthropic";
import { distanceBetween, gridAtDistance, pngFromGrid, randomGrid, randomPng } from "./fakes/png";

const COST = 8;
let h: Harness;
let u: TestUser;
let opto: TestPersona;
let bakery: TestPersona;
let plain: TestPersona;

before(async () => {
  h = await startHarness();
  u = await h.newUser("images");
  opto = await h.newPersona(u, "optometry");
  bakery = await h.newPersona(u, "bakery");
  plain = await h.newPersona(u, "bakery");
  await setSettings(u, plain, { palette: [] });
});

beforeEach(async () => {
  h.resetFakes();
  await h.setCredits(u.id, 1000);
});

after(async () => {
  await h?.stop();
});

const make = (persona: TestPersona, body: Record<string, unknown> = {}) =>
  u.client.post(`/api/personas/${persona.id}/media/social-image`, {
    platform: "instagram",
    topic: "Why independent practices win on craft and care",
    ...body,
  });
const reply = (value: unknown): Responder => () => ({ json: value });

async function addToRegistry(persona: TestPersona, png: Buffer, platform = "instagram") {
  const res = await u.client.postForm(
    `/api/personas/${persona.id}/used-media`,
    imageForm(png, "used.png", "image/png", { platform, usedAt: new Date(Date.now() - 20 * 86_400_000).toISOString(), caption: "used before", label: "old post" })
  );
  assert.equal(res.status, 201, res.text);
}

describe("a generated social image", () => {
  it("reaches the fakes, is stored with its brief, and is served back", async () => {
    const brief = makeBrief({ family: "C", aspect: "4:5", title: "Evening light in the lab", alt_text: "A quiet exam lane at dusk", keywords: ["dusk", "lane", "glass"] });
    h.anthropic.artQueue.push(reply(brief));
    const png = await randomPng(600);
    h.freepik.queue.push(png);
    const res = await make(opto);
    assert.equal(res.status, 201, res.text);
    assert.equal(h.anthropic.count("art"), 1, "the fake LLM saw no art director request");
    assert.equal(h.anthropic.requests[0].apiKey, "fake");
    assert.match(h.anthropic.requests[0].model, /sonnet/i);
    assert.equal(h.freepik.starts.length, 1, "the fake image provider saw no request");
    assert.equal(h.freepik.starts[0].apiKey, "fake");
    assertNothingLeftTheMachine(h);

    const { asset, brief: returned, duplicate } = res.json();
    assert.equal(duplicate, null);
    assert.deepEqual(returned, { ...brief, risk_flags: ["none"] });
    const row = await prisma.mediaAsset.findUniqueOrThrow({ where: { id: asset.id } });
    assert.equal(row.personaId, opto.id);
    assert.equal(row.source, "ai");
    assert.equal(row.title, "Evening light in the lab");
    assert.equal(row.altText, "A quiet exam lane at dusk");
    assert.deepEqual(row.keywords, ["dusk", "lane", "glass"]);
    assert.equal(row.family, "C");
    assert.deepEqual(row.brief, { ...brief, risk_flags: ["none"] });
    assert.equal(row.prompt, brief.prompt);
    assert.deepEqual([row.width, row.height], [600, 600]);
    const served = await h.client().get(row.url);
    assert.equal(served.status, 200);
    assert.equal(served.headers.get("content-type"), "image/png");
    assert.ok(served.bytes.equals(png), "the stored image differs from what the provider returned");
    assert.equal(await h.credits(u.id), 1000 - COST, "credits are charged exactly once");
  });

  it("the Mystic request carries the company palette, model, aspect and resolution", async () => {
    h.anthropic.artQueue.push(reply(makeBrief({ family: "A", aspect: "1:1" })), reply(makeBrief({ family: "C", aspect: "4:5" })));
    await make(opto);
    await make(opto);
    const [a, c] = h.freepik.starts.map((s) => s.body);
    assert.deepEqual(a.styling, {
      colors: [
        { color: "#DCB88F", weight: 0.8 },
        { color: "#B79875", weight: 0.6 },
        { color: "#775539", weight: 0.5 },
        { color: "#693C1D", weight: 0.4 },
        { color: "#2A465D", weight: 0.3 },
      ],
    });
    assert.equal(a.model, "realism");
    assert.equal(a.aspect_ratio, "square_1_1");
    assert.equal(a.resolution, "2k");
    assert.equal(c.model, "super_real");
    assert.equal(c.aspect_ratio, "social_post_4_5");
    assert.deepEqual(c.styling, a.styling);
  });

  it("each company gets its own palette, and a company without one sends no styling", async () => {
    await make(bakery);
    await make(plain);
    await make(opto);
    const [b, p, o] = h.freepik.starts.map((s) => s.body);
    assert.deepEqual(b.styling, { colors: [{ color: "#F2D4A0", weight: 0.7 }, { color: "#8B5A2B", weight: 0.4 }] });
    assert.equal("styling" in p, false, "a persona without a palette must not send styling");
    assert.notDeepEqual(o.styling, b.styling);
    assert.equal(typeof p.prompt, "string");
  });

  it("the art director prompt holds only that company's data, and describes colours in words", async () => {
    await make(opto);
    await make(bakery);
    const [o, b] = h.anthropic.of("art");
    assert.match(o.system, COMPANY_MARKERS.optometry.own);
    assert.doesNotMatch(o.system, COMPANY_MARKERS.optometry.foreign);
    assert.match(b.system, COMPANY_MARKERS.bakery.own);
    assert.doesNotMatch(b.system, COMPANY_MARKERS.bakery.foreign);
    assert.match(o.system, /phoropter/);
    assert.match(o.system, /FORBIDDEN CONTENT/);
    assert.doesNotMatch(o.system, /#DCB88F|#2A465D/i, "hex codes belong in the generator parameter, not the brief prompt");
    assert.match(o.system, /PALETTE\nDominant colours/);
    assert.match(b.system, /a sourdough loaf, a croissant, or a fruit pie/);
    assert.match(o.user, /Platform: instagram/);
    assert.match(o.user, /Why independent practices win/);
  });

  it("earlier concepts are passed to the art director so it does not repeat itself, per company", async () => {
    h.anthropic.artQueue.push(reply(makeBrief({ concept: "a brass lens ring on slate at noon" })));
    await make(opto);
    await make(opto);
    await make(bakery);
    const [, second, third] = h.anthropic.of("art");
    assert.match(second.user, /IMAGES ALREADY USED/);
    assert.match(second.user, /a brass lens ring on slate at noon/);
    assert.doesNotMatch(third.user, /brass lens ring/, "one company's concepts leaked to another");
  });

  it("platform and topic are what the art director sees", async () => {
    await make(opto, { platform: "linkedin", topic: "Margins and rebates for practice owners" });
    const art = h.anthropic.of("art")[0];
    assert.match(art.user, /^Platform: linkedin/);
    assert.match(art.user, /Margins and rebates/);
  });
});

describe("failures refund the credit and keep the response generic", () => {
  const cases: [string, () => void, number, RegExp?][] = [
    ["Freepik rejects the request", () => h.freepik.queue.push("fail-start"), 502],
    ["Freepik reports the task as failed", () => h.freepik.queue.push("fail-task"), 502],
    ["the art director is down", () => h.anthropic.artQueue.push(() => ({ status: 500 })), 502, /art director/],
    ["the art director returns prose", () => h.anthropic.artQueue.push(() => ({ text: "Sorry, I cannot do that." })), 502, /art director/],
    ["the art director returns invalid JSON", () => h.anthropic.artQueue.push(() => ({ text: "{ prompt: nope" })), 502, /art director/],
    ["the brief names an unknown family", () => h.anthropic.artQueue.push(reply(makeBrief({ family: "B" }))), 502, /art director/],
    ["the brief has a too short prompt", () => h.anthropic.artQueue.push(reply(makeBrief({ prompt: "too short" }))), 502, /art director/],
    ["the brief has no keywords", () => h.anthropic.artQueue.push(reply(makeBrief({ keywords: [] }))), 502, /art director/],
    ["the brief has an unsupported aspect", () => h.anthropic.artQueue.push(reply(makeBrief({ aspect: "16:9" }))), 502, /art director/],
  ];
  for (const [name, arrange, status, message] of cases) {
    it(`${name}: ${status}, one refund, no asset`, async () => {
      const assetsBefore = await prisma.mediaAsset.count({ where: { personaId: bakery.id } });
      arrange();
      const res = await make(bakery);
      assert.equal(res.status, status, res.text);
      if (message) assert.match(res.json().error, message);
      assert.doesNotMatch(res.text, /fake|Anthropic|magnific|freepik|http:\/\/127/i, "provider details leaked");
      assert.equal(await h.credits(u.id), 1000, "the credit was not refunded");
      assert.equal(await prisma.mediaAsset.count({ where: { personaId: bakery.id } }), assetsBefore);
    });
  }

  it("insufficient credits answer 402 with a code, before any provider is called", async () => {
    await h.setCredits(u.id, COST - 1);
    const res = await make(bakery);
    assert.equal(res.status, 402);
    assert.equal(res.json().code, "insufficient_credits");
    assert.equal(h.anthropic.count(), 0);
    assert.equal(h.freepik.starts.length, 0);
    assert.equal(await h.credits(u.id), COST - 1);
  });
});

describe("duplicate protection on generated images", () => {
  it("an image identical to one already used is regenerated once with the reason, then flagged", async () => {
    const assetsBefore = await prisma.mediaAsset.count({ where: { personaId: bakery.id } });
    const used = await randomPng();
    await addToRegistry(bakery, used);
    h.freepik.mode = "fixed";
    h.freepik.fixedPng = used;
    const res = await make(bakery);
    assert.equal(res.status, 201, res.text);
    assert.equal(h.freepik.starts.length, 2, "exactly one regeneration");
    assert.equal(h.anthropic.count("art"), 2);
    assert.match(h.anthropic.of("art")[1].user, /rendered too close to an image already used/);
    assert.match(h.anthropic.of("art")[1].user, /old post/);
    const { duplicate } = res.json();
    assert.equal(duplicate.verdict, "duplicate");
    assert.equal(duplicate.matches[0].label, "old post");
    assert.ok(duplicate.matches[0].score <= 10);
    assert.equal(await h.credits(u.id), 1000 - COST, "a regeneration must not be charged again");
    assert.equal((await prisma.mediaAsset.count({ where: { personaId: bakery.id } })) - assetsBefore, 1);
  });

  it("a different image on the second try clears the flag", async () => {
    const used = await randomPng();
    await addToRegistry(bakery, used);
    const fresh = await randomPng();
    h.freepik.queue.push(used, fresh);
    const res = await make(bakery);
    assert.equal(res.status, 201);
    assert.equal(h.freepik.starts.length, 2);
    assert.equal(res.json().duplicate, null);
    const row = await prisma.mediaAsset.findUniqueOrThrow({ where: { id: res.json().asset.id } });
    const stored = await h.client().get(row.url);
    assert.equal(await distanceBetween(stored.bytes, fresh), 0, "the saved asset is the regenerated image");
  });

  it("a near copy is flagged as similar rather than duplicate", async () => {
    const grid = randomGrid();
    await addToRegistry(bakery, await pngFromGrid(grid));
    const near = await gridAtDistance(grid, 12, 16);
    h.freepik.mode = "fixed";
    h.freepik.fixedPng = near.png;
    const res = await make(bakery);
    assert.equal(res.json().duplicate.verdict, "similar");
    assert.equal(h.freepik.starts.length, 2);
  });

  it("another company's registry is never consulted", async () => {
    const used = await randomPng();
    await addToRegistry(opto, used);
    h.freepik.queue.push(used);
    const res = await make(bakery);
    assert.equal(res.json().duplicate, null);
    assert.equal(h.freepik.starts.length, 1);
  });

  it("FINDING: the abandoned first render of a regenerated image is not left behind in storage", async () => {
    const used = await randomPng();
    await addToRegistry(plain, used);
    h.freepik.mode = "fixed";
    h.freepik.fixedPng = used;
    await make(plain);
    const dir = path.join(h.storageDir, "generated", plain.id);
    const files = existsSync(dir) ? readdirSync(dir) : [];
    const assets = await prisma.mediaAsset.count({ where: { personaId: plain.id } });
    assert.equal(files.length, assets, `${files.length} files on disk for ${assets} gallery images`);
  });
});

describe("the plain image generator and the gallery", () => {
  it("POST media/generate stores the image and charges once", async () => {
    const res = await u.client.post(`/api/personas/${bakery.id}/media/generate`, { prompt: "A rustic loaf on flour dusted wood", aspectRatio: "1:1", resolution: "1K" });
    assert.equal(res.status, 201, res.text);
    assert.equal(h.freepik.starts.length, 1);
    assert.equal(h.freepik.starts[0].body.aspect_ratio, "square_1_1");
    assert.equal(h.freepik.starts[0].body.resolution, "1k");
    assert.equal("styling" in h.freepik.starts[0].body, false);
    assert.equal(await h.credits(u.id), 1000 - COST);
  });

  it("the gallery lists newest first and only this persona's images", async () => {
    await make(plain);
    await make(plain);
    const list = (await u.client.get(`/api/personas/${plain.id}/media`)).json() as { createdAt: string; personaId: string }[];
    assert.ok(list.length >= 2);
    assert.ok(list.every((a) => a.personaId === plain.id));
    const times = list.map((a) => Date.parse(a.createdAt));
    assert.deepEqual([...times].sort((x, y) => y - x), times);
  });
});

describe("hygiene", () => {
  it("nothing left the machine", () => {
    assertNothingLeftTheMachine(h);
  });
});
