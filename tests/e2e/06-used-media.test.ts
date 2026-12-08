import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import sharp from "sharp";
import { startHarness, prisma, type Harness, type TestPersona, type TestUser } from "./harness";
import { imageForm } from "./client";
import { assertGenericError, assertNothingLeftTheMachine } from "./helpers";
import { gridAtDistance, paddedPng, pngFromGrid, randomGrid, randomPng, reencodeAsJpeg } from "./fakes/png";

let h: Harness;
let u: TestUser;
let p: TestPersona;
let q: TestPersona;
let base = "";

before(async () => {
  h = await startHarness();
  u = await h.newUser("registry");
  p = await h.newPersona(u, "bakery");
  q = await h.newPersona(u, "optometry");
  base = `/api/personas/${p.id}/used-media`;
});

after(async () => {
  await h?.stop();
});

const daysAgo = (n: number) => new Date(Date.now() - n * 86_400_000).toISOString();
const add = (png: Buffer, fields: Record<string, string> = {}, persona = p, type = "image/png", name = "used.png") =>
  u.client.postForm(`/api/personas/${persona.id}/used-media`, imageForm(png, name, type, { platform: "instagram", usedAt: daysAgo(10), caption: "caption", ...fields }));
const check = (png: Buffer, fields: Record<string, string> = {}, persona = p, type = "image/png") =>
  u.client.postForm(`/api/personas/${persona.id}/used-media/check`, imageForm(png, "check.png", type, fields));
const rows = (persona = p) => prisma.imageFingerprint.findMany({ where: { personaId: persona.id }, orderBy: { createdAt: "asc" } });

describe("adding entries", () => {
  it("a past entry is recorded as posted and appears in the list", async () => {
    const png = await randomPng();
    const res = await add(png, { label: "Spring promo", caption: "The first caption" });
    assert.equal(res.status, 201, res.text);
    assert.equal(res.json().source, "posted");
    assert.deepEqual(res.json().similar, []);
    assert.match(res.json().hash, /^[0-9a-f]{16}$/);
    const list = (await u.client.get(base)).json();
    const entry = list.find((e: { id: string }) => e.id === res.json().id);
    assert.equal(entry.label, "Spring promo");
    assert.equal(entry.platform, "instagram");
    assert.equal(entry.captionPreview, "The first caption");
    assert.equal(entry.source, "posted");
  });

  it("a future date is recorded as scheduled", async () => {
    const res = await add(await randomPng(), { usedAt: new Date(Date.now() + 5 * 86_400_000).toISOString() });
    assert.equal(res.status, 201);
    assert.equal(res.json().source, "scheduled");
  });

  it("optional fields may be empty and long ones are previewed, not truncated in storage", async () => {
    const empty = await add(await randomPng(), { caption: "", label: "" });
    assert.equal(empty.status, 201, empty.text);
    const long = await add(await randomPng(), { caption: "w".repeat(5000), label: "L".repeat(120) });
    assert.equal(long.status, 201, long.text);
    const list = (await u.client.get(base)).json() as { id: string; captionPreview: string | null; label: string | null }[];
    assert.equal(list.find((e) => e.id === empty.json().id)?.captionPreview, null);
    assert.equal(list.find((e) => e.id === empty.json().id)?.label, null);
    assert.equal(list.find((e) => e.id === long.json().id)?.captionPreview?.length, 160);
    const stored = await prisma.imageFingerprint.findUniqueOrThrow({ where: { id: long.json().id } });
    assert.equal(stored.caption?.length, 5000);
  });

  it("jpeg and webp uploads are accepted", async () => {
    const png = await randomPng();
    assert.equal((await add(await reencodeAsJpeg(png), {}, p, "image/jpeg", "a.jpg")).status, 201);
    const webp = await sharp(await randomPng()).webp().toBuffer();
    assert.equal((await add(webp, {}, p, "image/webp", "a.webp")).status, 201);
  });
});

describe("duplicate detection", () => {
  it("the same image twice is a 409 and adds nothing", async () => {
    const png = await randomPng();
    assert.equal((await add(png, { label: "original" })).status, 201);
    const before = (await rows()).length;
    const again = await add(png, { label: "again" });
    assert.equal(again.status, 409, again.text);
    assert.match(again.json().error, /already in the registry: original/);
    assert.equal((await rows()).length, before);
  });

  it("a re-encoded, resized copy is detected", async () => {
    const png = await randomPng(512);
    assert.equal((await add(png)).status, 201);
    const copy = await reencodeAsJpeg(png);
    const res = await add(copy, {}, p, "image/jpeg", "copy.jpg");
    assert.equal(res.status, 409, `a lossy 256px copy was accepted: ${res.text}`);
    const small = await sharp(png).resize(120, 120).png().toBuffer();
    assert.equal((await add(small)).status, 409, "a 120px copy was accepted");
    const webp = await sharp(png).webp({ quality: 50 }).toBuffer();
    assert.equal((await add(webp, {}, p, "image/webp", "copy.webp")).status, 409, "a webp copy was accepted");
  });

  it("an unrelated image is accepted", async () => {
    assert.equal((await add(await randomPng())).status, 201);
    assert.equal((await add(await randomPng())).status, 201);
  });

  it("a near copy is accepted but reported as similar", async () => {
    const grid = randomGrid();
    assert.equal((await add(await pngFromGrid(grid))).status, 201);
    const near = await gridAtDistance(grid, 12, 16);
    const res = await add(near.png);
    assert.equal(res.status, 201, res.text);
    assert.ok(res.json().similar.length >= 1, "no similar match reported");
    assert.ok(res.json().similar[0].score >= 11 && res.json().similar[0].score <= 17);
  });

  it("the same image on another platform within 48 hours is one campaign; later it is a repeat", async () => {
    const png = await randomPng();
    const at = daysAgo(3);
    assert.equal((await add(png, { platform: "instagram", usedAt: at })).status, 201);
    const within = new Date(Date.parse(at) + 6 * 3_600_000).toISOString();
    assert.equal((await add(png, { platform: "facebook", usedAt: within })).status, 201, "cross-post within 48h should be allowed");
    const later = new Date(Date.parse(at) + 5 * 86_400_000).toISOString();
    assert.equal((await add(png, { platform: "linkedin", usedAt: later })).status, 409, "the same image 5 days later is a repeat");
    assert.equal((await add(png, { platform: "instagram", usedAt: within })).status, 409, "same platform is always a repeat");
  });

  it("another company's registry is separate", async () => {
    const png = await randomPng();
    assert.equal((await add(png)).status, 201);
    assert.equal((await add(png, {}, q)).status, 201);
  });
});

describe("the check tool", () => {
  it("reports duplicate with the closest matches first, ok for unrelated, and never writes", async () => {
    const grid = randomGrid();
    const exact = await pngFromGrid(grid);
    await add(exact, { label: "exact one" });
    const near = await gridAtDistance(grid, 12, 16);
    await add(near.png, { label: "near one" });
    const count = (await rows()).length;
    const dup = (await check(exact)).json();
    assert.equal(dup.verdict, "duplicate");
    assert.equal(dup.matches[0].label, "exact one");
    assert.ok(dup.matches.length >= 2);
    assert.ok(dup.matches[0].score <= dup.matches[1].score, "matches are not sorted by closeness");
    // Random grids can land within 17 bits of an earlier one by chance; try a few until one is truly unrelated.
    let none = (await check(await randomPng())).json();
    for (let i = 0; i < 8 && none.verdict !== "ok"; i++) none = (await check(await randomPng())).json();
    assert.equal(none.verdict, "ok");
    assert.deepEqual(none.matches, []);
    assert.equal((await rows()).length, count, "checking must not add entries");
  });

  it("with a platform, a recent post on another platform is not a conflict", async () => {
    const png = await randomPng();
    await add(png, { platform: "instagram", usedAt: new Date(Date.now() - 3_600_000).toISOString() });
    assert.equal((await check(png, { platform: "instagram" })).json().verdict, "duplicate");
    assert.equal((await check(png, { platform: "facebook" })).json().verdict, "ok");
    assert.equal((await check(png)).json().verdict, "duplicate");
  });

  it("only looks at this company's registry", async () => {
    const png = await randomPng();
    await add(png, {}, q);
    assert.equal((await check(png)).json().verdict, "ok");
    assert.equal((await check(png, {}, q)).json().verdict, "duplicate");
  });
});

describe("deleting", () => {
  it("removes the entry, frees the image, and a second delete is 404", async () => {
    const png = await randomPng();
    const id = (await add(png)).json().id;
    assert.equal((await check(png)).json().verdict, "duplicate");
    const del = await u.client.del(`${base}/${id}`);
    assert.equal(del.status, 200);
    assert.equal((await check(png)).json().verdict, "ok");
    assert.equal((await u.client.del(`${base}/${id}`)).status, 404);
    assert.equal((await add(png)).status, 201, "a deleted entry must not keep blocking the image");
  });

  it("cannot delete an entry through another persona's route", async () => {
    const id = (await add(await randomPng())).json().id;
    assert.equal((await u.client.del(`/api/personas/${q.id}/used-media/${id}`)).status, 404);
    assert.ok(await prisma.imageFingerprint.findUnique({ where: { id } }));
  });
});

describe("files that are not images", () => {
  const notImages: [string, Buffer, string, string][] = [
    ["text called .png", Buffer.from("hello, this is not a picture"), "image/png", "a.png"],
    ["empty file", Buffer.alloc(0), "image/png", "a.png"],
    ["svg", Buffer.from("<svg xmlns='http://www.w3.org/2000/svg' width='9' height='8'/>"), "image/png", "a.png"],
    ["html", Buffer.from("<html><script>alert(1)</script></html>"), "image/png", "a.png"],
    ["pdf", Buffer.from("%PDF-1.4\n%fake"), "image/png", "a.png"],
    ["gif", Buffer.from("R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7", "base64"), "image/gif", "a.gif"],
  ];
  for (const [name, data, type, file] of notImages) {
    it(`${name} is rejected by add and by check`, async () => {
      assertGenericError(await add(data, {}, p, type, file), [400], `add ${name}`);
      assertGenericError(await check(data, {}, p, type), [400], `check ${name}`);
    });
  }

  it("a truncated PNG is rejected", async () => {
    const png = await randomPng();
    assertGenericError(await add(png.subarray(0, 80)), [400], "truncated png");
  });

  it("a jpeg renamed .png is still accepted because the content is what counts", async () => {
    const jpeg = await reencodeAsJpeg(await randomPng());
    assert.equal((await add(jpeg, {}, p, "image/png", "really-jpeg.png")).status, 201);
  });
});

describe("size limit", () => {
  const LIMIT = 15 * 1024 * 1024;
  it("accepts exactly 15 MB and rejects one byte more with a clear 400", async () => {
    const exact = await add(await paddedPng(LIMIT));
    assert.equal(exact.status, 201, `exactly 15 MB: ${exact.status} ${exact.text.slice(0, 120)}`);
    const over = await add(await paddedPng(LIMIT + 1));
    assertGenericError(over, [400], "15 MB + 1");
    assert.match(over.json().error, /15MB/);
    const checkOver = await check(await paddedPng(LIMIT + 1));
    assertGenericError(checkOver, [400], "check 15 MB + 1");
  });
});

describe("many entries", () => {
  it("are listed newest first by usage date, whatever the order they were added in", async () => {
    const days = [40, 3, 77, 12, 25, 1, 60, 8, 31, 5, 90, 19];
    const platform = ["instagram", "facebook", "linkedin"];
    const ids = new Map<string, number>();
    for (const [i, d] of days.entries()) {
      const res = await add(await randomPng(), { usedAt: daysAgo(d), platform: platform[i % 3], label: `many-${d}` });
      assert.equal(res.status, 201, res.text);
      ids.set(res.json().id, d);
    }
    const list = (await u.client.get(base)).json() as { id: string; usedAt: string; label: string | null }[];
    const mine = list.filter((e) => ids.has(e.id));
    assert.equal(mine.length, days.length);
    assert.deepEqual(mine.map((e) => ids.get(e.id)), [...days].sort((a, b) => a - b), "list order is not newest first");
    const all = list.map((e) => Date.parse(e.usedAt));
    assert.deepEqual([...all].sort((a, b) => b - a), all);
  });
});

describe("hygiene", () => {
  it("nothing left the machine", () => {
    assertNothingLeftTheMachine(h);
  });
});
