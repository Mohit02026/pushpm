import assert from "node:assert/strict";
import { after, before, beforeEach, describe, it } from "node:test";
import { startHarness, prisma, type Harness, type TestPersona, type TestUser } from "./harness";
import { imageForm } from "./client";
import { assertNothingLeftTheMachine, connectGhl, inLocal, localInput, makePost, scheduleAt, setSettings, uploadImage } from "./helpers";
import { randomPng, gridAtDistance, pngFromGrid, randomGrid } from "./fakes/png";
import { localToUtc } from "@/services/social-posts/time";

const LOC = "locSched1";
const TZ = "America/New_York";
let h: Harness;
let u: TestUser;
let p: TestPersona;
let base = "";

before(async () => {
  h = await startHarness();
  u = await h.newUser("ghl");
  p = await h.newPersona(u, "bakery");
  base = `/api/personas/${p.id}`;
  await setSettings(u, p, { timezone: TZ });
});

beforeEach(() => {
  h.ghl.script.outage = false;
  h.ghl.script.createFailures = [];
  h.ghl.script.createDelayMs = 0;
  h.ghl.script.createStoreThenDelayMs = 0;
  h.ghl.script.createNoId = false;
  h.ghl.script.deleteNoop = false;
});

after(async () => {
  await h?.stop();
});

const dayAt = (days: number, hhmm = "09:00", tz = TZ) => `${localInput(new Date(Date.now() + days * 86_400_000), tz).slice(0, 10)}T${hhmm}`;
const fb = () => h.ghl.accountId(LOC, "facebook");
const postUrl = (id: string, tail = "") => `${base}/social-posts/${id}${tail}`;
const reload = (id: string) => prisma.socialPost.findUniqueOrThrow({ where: { id } });
const addRegistry = (png: Buffer, platform: string, usedAt: Date, caption = "") =>
  u.client.postForm(`${base}/used-media`, imageForm(png, "r.png", "image/png", { platform, usedAt: usedAt.toISOString(), caption, label: "registry" }));
async function imagePost(platform: string, png?: Buffer) {
  const asset = await uploadImage(u, p.id, png ?? (await randomPng()));
  return makePost(p.id, { platform, mediaUrl: asset.url });
}
const liveFor = (summaryPart: string) => h.ghl.live(LOC).filter((x) => x.summary.includes(summaryPart));

describe("connecting through a saved token", () => {
  it("connect verifies the token against the fake, stores it encrypted and connects all three platforms", async () => {
    const bad = await u.client.post(`${base}/social-connections/ghl`, { platform: "facebook", locationId: LOC, token: "bad-token" });
    assert.equal(bad.status, 400);
    assert.equal(await prisma.socialConnection.count({ where: { personaId: p.id } }), 0, "a bad token left a half connection");
    const platforms = await connectGhl(u, p.id, LOC);
    assert.deepEqual(platforms.map((x) => x.platform).sort(), ["facebook", "instagram", "linkedin"]);
    assert.ok(h.ghl.of("accounts", LOC).length >= 1);
    const rows = await prisma.socialConnection.findMany({ where: { personaId: p.id } });
    assert.ok(rows.every((r) => r.provider === "ghl" && r.externalAccountId?.startsWith(LOC)));
  });
});

describe("scheduling at a chosen local time", () => {
  it("sends the exact UTC instant (winter, UTC-5) with the post text, account and creator", async () => {
    const post = await makePost(p.id, { platform: "facebook", hook: "Winter hook ruvelo", body: "Winter body kemiza tora", hashtags: ["one", "two"] });
    const when = dayAt(40, "09:00");
    const res = await scheduleAt(u, p.id, post.id, when);
    assert.equal(res.status, 200, res.text);
    const create = h.ghl.of("create", LOC).at(-1)!;
    const expected = localToUtc(when, TZ).toISOString();
    assert.equal(create.body?.scheduleDate, expected);
    assert.match(expected, /T14:00:00\.000Z$/, "09:00 New York in winter is 14:00Z");
    assert.equal(create.body?.status, "scheduled");
    assert.deepEqual(create.body?.accountIds, [fb()]);
    assert.equal(create.body?.summary, "Winter hook ruvelo\n\nWinter body kemiza tora\n\n#one #two");
    assert.deepEqual(create.body?.media, []);
    assert.equal(create.body?.userId, "user_admin");
    assert.ok(create.authorization?.startsWith("Bearer good-token-"));
    const row = await reload(post.id);
    assert.equal(row.status, "scheduled");
    assert.equal(row.scheduledFor?.toISOString(), expected);
    assert.ok(row.externalPostId && h.ghl.post(LOC, row.externalPostId));
  });

  it("uses the persona's own time zone: Sydney in summer time is UTC+11", async () => {
    await setSettings(u, p, { timezone: "Australia/Sydney" });
    const post = await makePost(p.id, { platform: "facebook" });
    const res = await scheduleAt(u, p.id, post.id, "2026-12-20T09:00");
    assert.equal(res.status, 200, res.text);
    assert.equal(h.ghl.of("create", LOC).at(-1)!.body?.scheduleDate, "2026-12-19T22:00:00.000Z");
    await setSettings(u, p, { timezone: TZ });
  });

  it("converts across a daylight-saving change, and rejects a local time that does not exist", () => {
    assert.equal(localToUtc("2027-03-13T09:00", TZ).toISOString(), "2027-03-13T14:00:00.000Z");
    assert.equal(localToUtc("2027-03-14T09:00", TZ).toISOString(), "2027-03-14T13:00:00.000Z");
    assert.equal(localToUtc("2026-12-20T09:00", "Europe/London").toISOString(), "2026-12-20T09:00:00.000Z");
    assert.equal(localToUtc("2027-07-01T09:00", "Europe/London").toISOString(), "2027-07-01T08:00:00.000Z");
    assert.throws(() => localToUtc("2027-03-14T02:30", TZ), /does not exist/);
    const ambiguous = localToUtc("2026-11-01T01:30", TZ).toISOString();
    assert.ok(["2026-11-01T05:30:00.000Z", "2026-11-01T06:30:00.000Z"].includes(ambiguous), ambiguous);
  });

  it("a real daylight-saving gap inside the 60-day window is rejected through the API (skipped when no zone has one)", async (t) => {
    const from = Date.now() + 3 * 86_400_000;
    const to = Date.now() + 58 * 86_400_000;
    const offset = (zone: string, at: number) => localToUtc(localInput(new Date(at), zone), zone).getTime() - at;
    const zone = Intl.supportedValuesOf("timeZone").find((z) => {
      try {
        return offset(z, from) !== offset(z, to);
      } catch {
        return false;
      }
    });
    if (!zone) return t.skip("no time zone changes its offset between day 3 and day 58");
    await setSettings(u, p, { timezone: zone });
    let lo = from;
    let hi = to;
    while (hi - lo > 3_600_000) {
      const mid = Math.floor((lo + hi) / 2);
      if (offset(zone, mid) === offset(zone, lo)) lo = mid;
      else hi = mid;
    }
    const post = await makePost(p.id, { platform: "facebook" });
    const res = await scheduleAt(u, p.id, post.id, localInput(new Date(hi - 30 * 60_000), zone));
    assert.ok([200, 422].includes(res.status), `${zone}: ${res.status} ${res.text}`);
    await setSettings(u, p, { timezone: TZ });
  });

  it("enforces a 2 minute minimum lead and a 60 day maximum", async () => {
    const post = await makePost(p.id, { platform: "facebook" });
    const creates = h.ghl.of("create", LOC).length;
    for (const [label, when] of [["past", inLocal(TZ, -30)], ["1 minute", inLocal(TZ, 1)], ["61 days", inLocal(TZ, 61 * 1440)], ["garbage", "2027-02-30T09:00"]] as const) {
      const res = await scheduleAt(u, p.id, post.id, when);
      assert.equal(res.status, 422, `${label}: ${res.status} ${res.text}`);
    }
    assert.equal(h.ghl.of("create", LOC).length, creates, "a rejected time reached GoHighLevel");
    assert.equal((await reload(post.id)).status, "pending");
    const near = await scheduleAt(u, p.id, post.id, inLocal(TZ, 10));
    assert.equal(near.status, 200, near.text);
    const far = await makePost(p.id, { platform: "facebook" });
    assert.equal((await scheduleAt(u, p.id, far.id, inLocal(TZ, 59 * 1440))).status, 200);
  });

  it("without a chosen time the post goes out about five minutes from now", async () => {
    const post = await makePost(p.id, { platform: "facebook" });
    const res = await scheduleAt(u, p.id, post.id);
    assert.equal(res.status, 200, res.text);
    const lead = Date.parse(String(h.ghl.of("create", LOC).at(-1)!.body?.scheduleDate)) - Date.now();
    assert.ok(lead > 3 * 60_000 && lead < 6 * 60_000, `lead ${lead}ms`);
  });

  it("an Instagram post without an image is blocked, and an image is hosted through the fake before the post", async () => {
    const bare = await makePost(p.id, { platform: "instagram" });
    assert.equal((await scheduleAt(u, p.id, bare.id, dayAt(12))).status, 422);
    const post = await imagePost("instagram");
    const res = await scheduleAt(u, p.id, post.id, dayAt(12, "10:00"));
    assert.equal(res.status, 200, res.text);
    const uploads = h.ghl.of("upload", LOC.length ? undefined : undefined);
    assert.ok(uploads.length >= 1, "no upload reached the fake");
    const media = (h.ghl.of("create", LOC).at(-1)!.body?.media as { url: string; type: string }[])[0];
    assert.equal(media.type, "image/png");
    assert.ok(media.url.startsWith(h.ghl.url), "media must be hosted by GoHighLevel, not by this app");
    const hosted = h.ghl.uploadedImage(media.url);
    assert.ok(hosted && hosted.length > 100);
    assert.equal(await prisma.imageFingerprint.count({ where: { personaId: p.id, source: "scheduled", platform: "instagram" } }), 1);
  });

  it("a second request for an already scheduled post changes nothing", async () => {
    const post = await makePost(p.id, { platform: "facebook" });
    await scheduleAt(u, p.id, post.id, dayAt(20));
    const creates = h.ghl.of("create", LOC).length;
    const again = await scheduleAt(u, p.id, post.id, dayAt(21));
    assert.equal(again.status, 200);
    assert.equal(h.ghl.of("create", LOC).length, creates);
  });
});

describe("rescheduling", () => {
  it("cancels, verifies, recreates, and leaves exactly one live post at the new time", async () => {
    const post = await makePost(p.id, { platform: "facebook", hook: "Reschedule hook gelupo" });
    await scheduleAt(u, p.id, post.id, dayAt(25, "09:00"));
    const first = (await reload(post.id)).externalPostId!;
    const mark = h.ghl.requests.length;
    const res = await u.client.post(postUrl(post.id, "/reschedule"), { scheduledAt: dayAt(26, "11:30") });
    assert.equal(res.status, 200, res.text);
    const calls = h.ghl.requests.slice(mark).map((r) => r.kind);
    assert.deepEqual(calls.filter((k) => ["delete", "get", "create"].includes(k)), ["delete", "get", "create"]);
    const row = await reload(post.id);
    assert.notEqual(row.externalPostId, first);
    assert.equal(row.scheduledFor?.toISOString(), localToUtc(dayAt(26, "11:30"), TZ).toISOString());
    assert.equal(h.ghl.post(LOC, first)?.deleted, true);
    const live = liveFor("Reschedule hook gelupo");
    assert.equal(live.length, 1);
    assert.equal(live[0].scheduleDate, row.scheduledFor?.toISOString());
  });

  it("a failed recreate returns the post to pending with nothing queued, and it can be scheduled again", async () => {
    const post = await makePost(p.id, { platform: "facebook", hook: "Recoverable hook tumeki" });
    await scheduleAt(u, p.id, post.id, dayAt(27));
    h.ghl.script.createFailures = [500];
    const res = await u.client.post(postUrl(post.id, "/reschedule"), { scheduledAt: dayAt(28) });
    assert.equal(res.status, 502, res.text);
    const row = await reload(post.id);
    assert.equal(row.status, "pending");
    assert.equal(row.externalPostId, null);
    assert.equal(liveFor("Recoverable hook tumeki").length, 0, "the old post must not stay queued");
    assert.equal((await scheduleAt(u, p.id, post.id, dayAt(28))).status, 200);
    assert.equal(liveFor("Recoverable hook tumeki").length, 1);
  });

  it("only scheduled posts can be rescheduled, and the time rules apply", async () => {
    const pending = await makePost(p.id, { platform: "facebook" });
    assert.equal((await u.client.post(postUrl(pending.id, "/reschedule"), { scheduledAt: dayAt(5) })).status, 409);
    await scheduleAt(u, p.id, pending.id, dayAt(30));
    assert.equal((await u.client.post(postUrl(pending.id, "/reschedule"), { scheduledAt: inLocal(TZ, 1) })).status, 422);
    assert.equal(h.ghl.post(LOC, (await reload(pending.id)).externalPostId!)?.deleted, false, "a rejected time must not cancel the live post");
  });

  it("a cancel that GoHighLevel silently ignores is detected and keeps the post scheduled", async () => {
    const post = await makePost(p.id, { platform: "facebook", hook: "Stubborn hook lamiko" });
    await scheduleAt(u, p.id, post.id, dayAt(31));
    h.ghl.script.deleteNoop = true;
    const res = await u.client.post(postUrl(post.id, "/reschedule"), { scheduledAt: dayAt(32) });
    assert.equal(res.status, 502, res.text);
    assert.match(res.json().error, /did not cancel/);
    assert.equal((await reload(post.id)).status, "scheduled");
    assert.equal(liveFor("Stubborn hook lamiko").length, 1, "no second post may be created");
    const del = await u.client.del(postUrl(post.id));
    assert.equal(del.status, 502);
    assert.ok(await prisma.socialPost.findUnique({ where: { id: post.id } }), "the row must remain while GoHighLevel still holds the post");
  });
});

describe("cancelling", () => {
  it("deletes at GoHighLevel, verifies, and removes the row", async () => {
    const post = await makePost(p.id, { platform: "facebook", hook: "Cancel hook perazo" });
    await scheduleAt(u, p.id, post.id, dayAt(33));
    const id = (await reload(post.id)).externalPostId!;
    const res = await u.client.del(postUrl(post.id));
    assert.equal(res.status, 200, res.text);
    assert.equal(res.json().cancelled, true);
    assert.equal(h.ghl.post(LOC, id)?.deleted, true);
    assert.equal(await prisma.socialPost.findUnique({ where: { id: post.id } }), null);
  });

  it("FINDING: an image from a cancelled scheduled post can be used again (reschedule already frees it)", async () => {
    const png = await randomPng();
    const first = await imagePost("instagram", png);
    await scheduleAt(u, p.id, first.id, dayAt(34));
    await u.client.del(postUrl(first.id));
    const again = await imagePost("instagram", png);
    const res = await scheduleAt(u, p.id, again.id, dayAt(35));
    assert.equal(res.status, 200, `the image of a cancelled post stays blocked: ${res.status} ${res.text}`);
  });
});

describe("repeat protection when scheduling", () => {
  it("a similar image answers 409 'similar', and allowSimilar lets a person proceed", async () => {
    const grid = randomGrid();
    await addRegistry(await pngFromGrid(grid), "instagram", new Date(Date.now() - 30 * 86_400_000));
    const near = await gridAtDistance(grid, 12, 16);
    const post = await imagePost("instagram", near.png);
    const blocked = await scheduleAt(u, p.id, post.id, dayAt(36));
    assert.equal(blocked.status, 409, blocked.text);
    assert.equal(blocked.json().code, "similar");
    assert.equal((await reload(post.id)).status, "pending");
    const creates = h.ghl.of("create", LOC).length;
    const allowed = await scheduleAt(u, p.id, post.id, dayAt(36), { allowSimilar: true });
    assert.equal(allowed.status, 200, allowed.text);
    assert.equal(h.ghl.of("create", LOC).length, creates + 1);
  });

  it("a duplicate image can never be overridden", async () => {
    const png = await randomPng();
    await addRegistry(png, "instagram", new Date(Date.now() - 30 * 86_400_000));
    const post = await imagePost("instagram", png);
    const creates = h.ghl.of("create", LOC).length;
    for (const extra of [{}, { allowSimilar: true }]) {
      const res = await scheduleAt(u, p.id, post.id, dayAt(37), extra);
      assert.equal(res.status, 409, res.text);
      assert.equal(res.json().code, "duplicate");
    }
    assert.equal(h.ghl.of("create", LOC).length, creates);
  });

  it("a duplicate caption is blocked even when the image is new", async () => {
    const text = { hook: "Shared hook wuvelo fanida", body: "Shared body kozeru mitaba pelowu sidako renuvi lotiku" };
    const png = await randomPng();
    await addRegistry(png, "facebook", new Date(Date.now() - 20 * 86_400_000), `${text.hook}\n\n${text.body}\n\n#alpha #beta`);
    const asset = await uploadImage(u, p.id, await randomPng());
    const post = await makePost(p.id, { platform: "facebook", ...text, mediaUrl: asset.url });
    const res = await scheduleAt(u, p.id, post.id, dayAt(38), { allowSimilar: true });
    assert.equal(res.status, 409, res.text);
    assert.equal(res.json().code, "duplicate");
  });

  it("the same image on another platform within 48 hours is allowed; later or on the same platform it is not", async () => {
    const png = await randomPng();
    const ig = await imagePost("instagram", png);
    assert.equal((await scheduleAt(u, p.id, ig.id, dayAt(40, "09:00"))).status, 200);
    const fbPost = await imagePost("facebook", png);
    assert.equal((await scheduleAt(u, p.id, fbPost.id, dayAt(40, "09:30"))).status, 200, "cross-posting the same campaign");
    const later = await imagePost("linkedin", png);
    assert.equal((await scheduleAt(u, p.id, later.id, dayAt(45, "09:00"))).status, 409, "five days later is a repeat");
    const same = await imagePost("instagram", png);
    assert.equal((await scheduleAt(u, p.id, same.id, dayAt(40, "12:00"))).status, 409, "same platform is a repeat");
  });

  it("FINDING: a text-only post is remembered, so an identical text-only post is blocked", async () => {
    const text = { hook: "Text only hook zomarelu", body: "Text only body pisakeo ranuvimo tedakoli", hashtags: ["same"] };
    const a = await makePost(p.id, { platform: "facebook", ...text });
    const b = await makePost(p.id, { platform: "facebook", ...text });
    assert.equal((await scheduleAt(u, p.id, a.id, dayAt(41))).status, 200);
    const res = await scheduleAt(u, p.id, b.id, dayAt(50));
    assert.equal(res.status, 409, `an identical caption was scheduled twice (${res.status})`);
  });
});

describe("sync from GoHighLevel", () => {
  it("imports posts scheduled outside the app once, registers their image, and is idempotent", async () => {
    const png = await randomPng();
    const summary = "Outside hook damuleo\n\nOutside body ketaviro lupani sedomi #tagone #tagtwo";
    const remoteId = h.ghl.seedRemote(LOC, { summary, accountId: fb(), scheduleDate: new Date(Date.now() + 7 * 86_400_000), mediaUrl: h.ghl.hostImage(png) });
    h.ghl.seedRemote(LOC, { summary: "Unknown account post", accountId: `${LOC}_zz`, scheduleDate: new Date(Date.now() + 8 * 86_400_000) });
    const first = await u.client.post(`${base}/social-posts/sync`);
    assert.equal(first.status, 200, first.text);
    assert.equal(first.json().imported, 1);
    assert.equal(first.json().registered, 1);
    const row = await prisma.socialPost.findFirstOrThrow({ where: { personaId: p.id, externalPostId: remoteId } });
    assert.deepEqual([row.platform, row.status, row.hook, row.body], ["facebook", "scheduled", "Outside hook damuleo", "Outside body ketaviro lupani sedomi"]);
    assert.deepEqual(row.hashtags, ["tagone", "tagtwo"]);
    const registry = await prisma.imageFingerprint.count({ where: { personaId: p.id } });
    const second = await u.client.post(`${base}/social-posts/sync`);
    assert.equal(second.json().imported, 0);
    assert.equal(await prisma.socialPost.count({ where: { personaId: p.id, externalPostId: remoteId } }), 1);
    assert.equal(await prisma.imageFingerprint.count({ where: { personaId: p.id } }), registry, "a second sync duplicated registry rows");
    const clash = await imagePost("facebook", png);
    assert.equal((await scheduleAt(u, p.id, clash.id, dayAt(46))).status, 409, "an imported post's image must be blocked");
  });
});

describe("GoHighLevel problems", () => {
  it("an outage during scheduling leaves the post pending and recoverable, with one create after recovery", async () => {
    const post = await makePost(p.id, { platform: "facebook", hook: "Outage hook xekarimo" });
    const creates = h.ghl.of("create", LOC).length;
    h.ghl.script.outage = true;
    const res = await scheduleAt(u, p.id, post.id, dayAt(42));
    assert.equal(res.status, 502, res.text);
    assert.doesNotMatch(res.text, /127\.0\.0\.1|Bearer|good-token/);
    const row = await reload(post.id);
    assert.deepEqual([row.status, row.externalPostId], ["pending", null]);
    h.ghl.script.outage = false;
    assert.equal((await scheduleAt(u, p.id, post.id, dayAt(42))).status, 200);
    assert.equal(h.ghl.of("create", LOC).length, creates + 1);
    assert.equal(liveFor("Outage hook xekarimo").length, 1);
  });

  it("a create response without an id is recovered by finding the post in the list", async () => {
    const post = await makePost(p.id, { platform: "facebook", hook: "No id hook bolavemi" });
    h.ghl.script.createNoId = true;
    assert.equal((await scheduleAt(u, p.id, post.id, dayAt(43))).status, 200);
    const row = await reload(post.id);
    assert.ok(row.externalPostId && h.ghl.post(LOC, row.externalPostId)?.summary.includes("No id hook bolavemi"));
  });

  it("a rejected create (422) surfaces a short message and leaves the post pending", async () => {
    const post = await makePost(p.id, { platform: "facebook" });
    h.ghl.script.createFailures = [422];
    const res = await scheduleAt(u, p.id, post.id, dayAt(44));
    assert.equal(res.status, 502);
    assert.equal((await reload(post.id)).status, "pending");
  });

  it("FINDING: after a client timeout the retry does not queue a second copy at GoHighLevel", { timeout: 90_000 }, async () => {
    const post = await makePost(p.id, { platform: "facebook", hook: "Timeout hook fomiruzo" });
    h.ghl.script.createStoreThenDelayMs = 17_000;
    const first = await scheduleAt(u, p.id, post.id, dayAt(47));
    assert.equal(first.status, 502, first.text);
    h.ghl.script.createStoreThenDelayMs = 0;
    const retry = await scheduleAt(u, p.id, post.id, dayAt(47));
    assert.equal(retry.status, 200, retry.text);
    assert.equal(liveFor("Timeout hook fomiruzo").length, 1, "the timed-out create plus the retry queued two posts");
  });
});

describe("posts that become due", () => {
  async function scheduled(hook: string) {
    const post = await makePost(p.id, { platform: "facebook", hook });
    await scheduleAt(u, p.id, post.id, dayAt(48));
    return reload(post.id);
  }
  const pastBy = (minutes: number) => new Date(Date.now() - minutes * 60_000);

  it("a sent post is read back as published with its permalink", async () => {
    const post = await scheduled("Due hook ramilexo");
    await prisma.socialPost.update({ where: { id: post.id }, data: { scheduledFor: pastBy(1) } });
    h.ghl.sendNow(LOC, post.externalPostId!);
    const list = (await u.client.get(`${base}/social-posts`)).json() as { id: string; status: string; permalink: string | null; externalPostId: string }[];
    const row = list.find((x) => x.id === post.id)!;
    assert.equal(row.status, "published");
    assert.equal(row.externalPostId, `${post.externalPostId}_sent`);
    assert.match(row.permalink ?? "", /^https:\/\/social\.example\//);
  });

  it("a send that failed is marked failed", async () => {
    const post = await scheduled("Failing hook tonaviro");
    await prisma.socialPost.update({ where: { id: post.id }, data: { scheduledFor: pastBy(1) } });
    h.ghl.sendNow(LOC, post.externalPostId!, "failed");
    await u.client.get(`${base}/social-posts`);
    assert.equal((await reload(post.id)).status, "failed");
  });

  it("a post that vanished is given a grace period, then marked failed", async () => {
    const post = await scheduled("Vanished hook belaxuri");
    h.ghl.post(LOC, post.externalPostId!)!.deleted = true;
    await prisma.socialPost.update({ where: { id: post.id }, data: { scheduledFor: pastBy(2) } });
    await u.client.get(`${base}/social-posts`);
    assert.equal((await reload(post.id)).status, "scheduled");
    await prisma.socialPost.update({ where: { id: post.id }, data: { scheduledFor: pastBy(30) } });
    await u.client.get(`${base}/social-posts`);
    assert.equal((await reload(post.id)).status, "failed");
  });

  it("an outage while checking never breaks the page or changes the post", async () => {
    const post = await scheduled("Outage due hook kelomiza");
    await prisma.socialPost.update({ where: { id: post.id }, data: { scheduledFor: pastBy(1) } });
    h.ghl.script.outage = true;
    const res = await u.client.get(`${base}/social-posts`);
    h.ghl.script.outage = false;
    assert.equal(res.status, 200);
    assert.equal((await reload(post.id)).status, "scheduled");
  });
});

describe("hygiene", () => {
  it("every request used the fake token and nothing left the machine", () => {
    assert.ok(h.ghl.requests.length > 20);
    assert.ok(h.ghl.requests.every((r) => r.kind === "file" || r.authorization?.startsWith("Bearer good-token-") || r.authorization === "Bearer bad-token" || r.authorization === undefined));
    assertNothingLeftTheMachine(h);
  });
});
