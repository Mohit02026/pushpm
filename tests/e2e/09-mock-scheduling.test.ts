import assert from "node:assert/strict";
import { after, before, beforeEach, describe, it } from "node:test";
import { startHarness, prisma, type Harness, type TestPersona, type TestUser } from "./harness";
import { assertNothingLeftTheMachine, inLocal, makePost, scheduleAt, setSettings } from "./helpers";

const TZ = "America/New_York";
let h: Harness;
let u: TestUser;
let p: TestPersona;
let base = "";

before(async () => {
  h = await startHarness();
  u = await h.newUser("mock");
  p = await h.newPersona(u, "bakery");
  base = `/api/personas/${p.id}`;
  await setSettings(u, p, { timezone: TZ });
  await prisma.socialConnection.create({ data: { personaId: p.id, platform: "instagram", handle: "mock_ig", provider: "mock" } });
  await prisma.socialConnection.create({ data: { personaId: p.id, platform: "facebook", handle: "mock_fb", provider: "mock" } });
  assert.equal((await u.client.post(`${base}/social-connections`, { platform: "twitter", handle: "mock_tw" })).status, 201);
});

beforeEach(() => {
  h.ghl.requests = [];
});

after(async () => {
  await h?.stop();
});

const reload = (id: string) => prisma.socialPost.findUniqueOrThrow({ where: { id } });
const noNetwork = () => {
  assert.equal(h.ghl.requests.length, 0, "GoHighLevel was contacted");
  assert.equal(h.anthropic.count(), 0, "the LLM was contacted");
  assert.equal(h.freepik.starts.length, 0, "the image provider was contacted");
  assertNothingLeftTheMachine(h);
};

describe("mock provider", () => {
  it("connections are marked mock and the list reflects them", async () => {
    const list = (await u.client.get(`${base}/social-connections`)).json() as { platform: string; provider: string | null }[];
    for (const platform of ["instagram", "facebook", "twitter"]) assert.equal(list.find((c) => c.platform === platform)?.provider, "mock");
  });

  it("publishing without a time goes live at once", async () => {
    const post = await makePost(p.id, { platform: "twitter" });
    const res = await scheduleAt(u, p.id, post.id);
    assert.equal(res.status, 200, res.text);
    const row = await reload(post.id);
    assert.equal(row.status, "published");
    assert.ok(row.publishedAt);
    noNetwork();
  });

  for (const platform of ["instagram", "facebook", "twitter"]) {
    it(`${platform}: a scheduled post stays scheduled, then the posts page marks it published once due`, async () => {
      const post = await makePost(p.id, { platform });
      const res = await scheduleAt(u, p.id, post.id, inLocal(TZ, 60 * 24));
      assert.equal(res.status, 200, res.text);
      let row = await reload(post.id);
      assert.equal(row.status, "scheduled");
      assert.match(row.externalPostId ?? "", /^mock_/);
      assert.ok(row.scheduledFor && row.scheduledFor.getTime() > Date.now() + 23 * 3_600_000);

      await u.client.get(`/dashboard/persona/${p.id}/social-posts`);
      assert.equal((await reload(post.id)).status, "scheduled", "a future post must not be published early");

      const due = new Date(Date.now() - 5 * 60_000);
      await prisma.socialPost.update({ where: { id: post.id }, data: { scheduledFor: due } });
      const page = await u.client.get(`/dashboard/persona/${p.id}/social-posts`);
      assert.equal(page.status, 200);
      row = await reload(post.id);
      assert.equal(row.status, "published");
      assert.equal(row.publishedAt?.getTime(), due.getTime());
      assert.equal(row.permalink, null);
      noNetwork();
    });
  }

  it("the posts API does the same due-sync", async () => {
    const post = await makePost(p.id, { platform: "twitter" });
    await scheduleAt(u, p.id, post.id, inLocal(TZ, 60 * 24));
    await prisma.socialPost.update({ where: { id: post.id }, data: { scheduledFor: new Date(Date.now() - 60_000) } });
    const list = (await u.client.get(`${base}/social-posts`)).json() as { id: string; status: string }[];
    assert.equal(list.find((x) => x.id === post.id)?.status, "published");
    noNetwork();
  });

  it("rescheduling only moves the time, and the time rules still apply", async () => {
    const post = await makePost(p.id, { platform: "facebook" });
    await scheduleAt(u, p.id, post.id, inLocal(TZ, 60 * 24));
    const res = await u.client.post(`${base}/social-posts/${post.id}/reschedule`, { scheduledAt: inLocal(TZ, 60 * 48) });
    assert.equal(res.status, 200, res.text);
    const row = await reload(post.id);
    assert.equal(row.status, "scheduled");
    assert.ok(row.scheduledFor && row.scheduledFor.getTime() > Date.now() + 47 * 3_600_000);
    assert.equal((await u.client.post(`${base}/social-posts/${post.id}/reschedule`, { scheduledAt: inLocal(TZ, 1) })).status, 422);
    noNetwork();
  });

  it("a scheduled mock post can be deleted without any remote call", async () => {
    const post = await makePost(p.id, { platform: "twitter" });
    await scheduleAt(u, p.id, post.id, inLocal(TZ, 60 * 24));
    const res = await u.client.del(`${base}/social-posts/${post.id}`);
    assert.equal(res.status, 200, res.text);
    assert.equal(res.json().cancelled, false);
    assert.equal(await prisma.socialPost.findUnique({ where: { id: post.id } }), null);
    noNetwork();
  });

  it("a platform that is not connected cannot be scheduled", async () => {
    await prisma.socialConnection.deleteMany({ where: { personaId: p.id, platform: "linkedin" } });
    const post = await makePost(p.id, { platform: "linkedin" });
    assert.equal((await scheduleAt(u, p.id, post.id, inLocal(TZ, 60 * 24))).status, 409);
  });
});
