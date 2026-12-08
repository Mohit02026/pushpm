import assert from "node:assert/strict";
import { after, before, beforeEach, describe, it } from "node:test";
import { startHarness, prisma, type Harness, type TestPersona, type TestUser } from "./harness";
import { assertNothingLeftTheMachine, connectGhl, inLocal, makePost, scheduleAt, setSettings, uploadImage } from "./helpers";
import { randomPng } from "./fakes/png";

const LOC = "locConc1";
const TZ = "America/New_York";
let h: Harness;
let u: TestUser;
let p: TestPersona;
let base = "";

before(async () => {
  h = await startHarness();
  u = await h.newUser("conc");
  p = await h.newPersona(u, "bakery");
  base = `/api/personas/${p.id}`;
  await setSettings(u, p, { timezone: TZ });
  await connectGhl(u, p.id, LOC);
});

beforeEach(async () => {
  h.resetFakes();
  h.ghl.script.createDelayMs = 300;
  h.anthropic.delayMs = 200;
  await h.setCredits(u.id, 1000);
});

after(async () => {
  await h?.stop();
});

const burst = <T>(n: number, fn: (i: number) => Promise<T>) => Promise.all(Array.from({ length: n }, (_, i) => fn(i)));
const when = (minutes: number) => inLocal(TZ, minutes);
const createsFor = (text: string) => h.ghl.of("create", LOC).filter((r) => String(r.body?.summary).includes(text));
const liveFor = (text: string) => h.ghl.live(LOC).filter((x) => x.summary.includes(text));
const statuses = (rs: { status: number }[]) => rs.map((r) => r.status).sort().join(",");

describe("simultaneous publish of one pending post", () => {
  it("5 text-only requests create exactly one post at GoHighLevel", async () => {
    const post = await makePost(p.id, { platform: "facebook", hook: "Burst text hook zilomaru" });
    const results = await burst(5, () => scheduleAt(u, p.id, post.id, when(60 * 24 * 3)));
    assert.equal(createsFor("Burst text hook zilomaru").length, 1, `GoHighLevel received ${createsFor("Burst text hook zilomaru").length} creates; responses ${statuses(results)}`);
    assert.equal(liveFor("Burst text hook zilomaru").length, 1);
    assert.ok(results.every((r) => r.status < 500), `server errors: ${statuses(results)}`);
    const row = await prisma.socialPost.findUniqueOrThrow({ where: { id: post.id } });
    assert.equal(row.status, "scheduled");
    assert.ok(h.ghl.post(LOC, row.externalPostId!), "the stored id is not the live post");
  });

  it("5 requests for a post with an image create exactly one post and one registry row", async () => {
    const asset = await uploadImage(u, p.id, await randomPng());
    const post = await makePost(p.id, { platform: "instagram", hook: "Burst image hook tamelisu", mediaUrl: asset.url });
    const results = await burst(5, () => scheduleAt(u, p.id, post.id, when(60 * 24 * 4)));
    assert.equal(createsFor("Burst image hook tamelisu").length, 1, `creates ${createsFor("Burst image hook tamelisu").length}; responses ${statuses(results)}`);
    assert.equal(await prisma.imageFingerprint.count({ where: { personaId: p.id, source: "scheduled", platform: "instagram" } }), 1);
  });
});

describe("simultaneous reschedule", () => {
  it("5 requests leave exactly one live post for the post", async () => {
    const post = await makePost(p.id, { platform: "facebook", hook: "Burst move hook rafuneko" });
    assert.equal((await scheduleAt(u, p.id, post.id, when(60 * 24 * 5))).status, 200);
    const results = await burst(5, (i) => u.client.post(`${base}/social-posts/${post.id}/reschedule`, { scheduledAt: when(60 * 24 * 6 + i * 30) }));
    const live = liveFor("Burst move hook rafuneko");
    assert.equal(live.length, 1, `${live.length} live copies queued at GoHighLevel; responses ${statuses(results)}`);
    const row = await prisma.socialPost.findUniqueOrThrow({ where: { id: post.id } });
    assert.ok(live.some((x) => x._id === row.externalPostId), "the stored id is not the live post");
    assert.ok(results.every((r) => r.status < 500), `server errors: ${statuses(results)}`);
  });
});

describe("simultaneous delete", () => {
  it("5 requests remove the post once, with no server errors and nothing left queued", async () => {
    const post = await makePost(p.id, { platform: "facebook", hook: "Burst delete hook nodevira" });
    assert.equal((await scheduleAt(u, p.id, post.id, when(60 * 24 * 7))).status, 200);
    const results = await burst(5, () => u.client.del(`${base}/social-posts/${post.id}`));
    assert.ok(results.some((r) => r.status === 200), `no request succeeded: ${statuses(results)}`);
    assert.ok(results.every((r) => r.status === 200 || r.status === 404), `unexpected statuses: ${statuses(results)}`);
    assert.equal(liveFor("Burst delete hook nodevira").length, 0);
    assert.equal(await prisma.socialPost.findUnique({ where: { id: post.id } }), null);
  });
});

describe("credits under simultaneous generation", () => {
  const gen = () => u.client.post(`${base}/social-posts`, { platform: "facebook" });

  it("two submits are charged for exactly two posts", async () => {
    const existing = await prisma.socialPost.count({ where: { personaId: p.id, platform: "facebook" } });
    const results = await burst(2, gen);
    assert.equal(statuses(results), "201,201");
    assert.equal(await h.credits(u.id), 1000 - 10);
    assert.equal(await prisma.socialPost.count({ where: { personaId: p.id, platform: "facebook" } }) - existing, 2);
  });

  it("FINDING: six simultaneous requests with credit for two never overdraw the balance", async () => {
    await h.setCredits(u.id, 10);
    const before = await prisma.socialPost.count({ where: { personaId: p.id } });
    const results = await burst(6, gen);
    const ok = results.filter((r) => r.status === 201).length;
    const credits = await h.credits(u.id);
    assert.ok(credits >= 0, `balance went to ${credits} after ${ok} successes (${statuses(results)})`);
    assert.ok(ok <= 2, `${ok} generations were served on 10 credits`);
    assert.equal(credits, 10 - ok * 5);
    assert.equal(await prisma.socialPost.count({ where: { personaId: p.id } }) - before, ok);
  });

  it("FINDING: four simultaneous social images with credit for two never overdraw the balance", { timeout: 120_000 }, async () => {
    await h.setCredits(u.id, 16);
    const results = await burst(4, () => u.client.post(`${base}/media/social-image`, { platform: "instagram", topic: "A loaf of bread on a wooden table" }));
    const ok = results.filter((r) => r.status === 201).length;
    const credits = await h.credits(u.id);
    assert.ok(credits >= 0 && ok <= 2, `balance ${credits}, ${ok} images served on 16 credits (${statuses(results)})`);
    assert.equal(credits, 16 - ok * 8);
  });
});

describe("hygiene", () => {
  it("nothing left the machine", () => {
    assertNothingLeftTheMachine(h);
  });
});
