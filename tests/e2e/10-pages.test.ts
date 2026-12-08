import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { after, before, describe, it } from "node:test";
import { startHarness, prisma, ROOT, type Harness, type TestPersona, type TestUser } from "./harness";
import { assertNothingLeftTheMachine, connectGhl, makePost, uploadImage } from "./helpers";
import { randomPng } from "./fakes/png";
import { fill, pagePatterns } from "./routes";

let h: Harness;
let a: TestUser;
let b: TestUser;
let pa: TestPersona;
let pb: TestPersona;
const ids: Record<string, string> = {};

const ERROR_TEXT = /Application error|Something went wrong|Unhandled Runtime Error|Internal Server Error|digest:/i;

before(async () => {
  h = await startHarness();
  a = await h.newUser("pages-a");
  b = await h.newUser("pages-b");
  pa = await h.newPersona(a, "optometry");
  pb = await h.newPersona(b, "bakery");
  ids.id = pa.id;
  await connectGhl(a, pa.id, "locPages1");
  await prisma.socialConnection.create({ data: { personaId: pa.id, platform: "twitter", handle: "tw", provider: "mock" } });
  const asset = await uploadImage(a, pa.id, await randomPng());
  await makePost(pa.id, { platform: "facebook" });
  await makePost(pa.id, { platform: "instagram", mediaUrl: asset.url });
  await makePost(pa.id, { platform: "twitter", status: "published" });
  await prisma.calendarEvent.create({ data: { personaId: pa.id, title: "Launch", date: new Date() } });
  const source = await prisma.contentSource.create({ data: { personaId: pa.id, url: "https://x.example/", domain: "x.example", title: "X", summary: "s" } });
  await prisma.scrapedLink.create({ data: { personaId: pa.id, sourceId: source.id, url: "https://x.example/a", title: "A", snippet: "s", type: "blog" } });
  await prisma.imageFingerprint.create({ data: { personaId: pa.id, source: "posted", hash: "0123456789abcdef", usedAt: new Date(), caption: "old", platform: "facebook", label: "L" } });
  assert.equal((await a.client.post(`/api/personas/${pa.id}/news`)).status, 201);
  assert.equal((await a.client.post(`/api/personas/${pa.id}/blogs`)).status, 201);
  assert.equal((await a.client.post(`/api/personas/${pa.id}/api-key`)).status, 201);
  assert.equal((await a.client.post(`/api/personas/${pa.id}/subscription`, { plan: "base" })).status, 403); // mock billing is off by default
  ids.editionId = (await prisma.newsEdition.findFirstOrThrow({ where: { personaId: pa.id } })).id;
});

after(async () => {
  await h?.stop();
});

function headingOf(pattern: string): string | null {
  const file = path.join(ROOT, "app", pattern.slice(1), "page.tsx");
  const match = /<h1[^>]*>([^<{]+)<\/h1>/.exec(readFileSync(file, "utf8"));
  return match ? match[1].trim() : null;
}

const decode = (html: string) => html.replace(/&#x27;|&#39;/g, "'").replace(/&amp;/g, "&").replace(/&quot;/g, '"');

describe("every dashboard page for a persona with data", () => {
  const patterns = pagePatterns();
  it("discovers the pages from the filesystem", () => {
    assert.ok(patterns.length >= 18, `found ${patterns.length} pages`);
  });

  for (const pattern of patterns) {
    it(`${pattern} renders`, async () => {
      const res = await a.client.get(fill(pattern, ids));
      if (pattern.endsWith("/[id]")) {
        assert.ok([200, 307, 308].includes(res.status), `${res.status}`);
        if (res.status !== 200) return assert.match(res.location ?? "", new RegExp(`/dashboard/persona/${pa.id}/`));
      }
      assert.equal(res.status, 200, `${res.status} ${res.text.slice(0, 200)}`);
      assert.doesNotMatch(res.text, ERROR_TEXT);
      const heading = headingOf(pattern);
      if (heading) assert.ok(decode(res.text).includes(heading), `heading "${heading}" not found`);
      if (pattern.includes("[id]")) assert.ok(decode(res.text).includes(pa.name), "the persona name is missing from the layout");
    });
  }

  for (const path of ["/", "/pricing", "/privacy", "/terms", "/login", "/register"]) {
    it(`public page ${path} renders`, async () => {
      const res = await h.client().get(path);
      assert.equal(res.status, 200);
      assert.doesNotMatch(res.text, ERROR_TEXT);
    });
  }
});

describe("pages for a persona that is missing or not yours", () => {
  const personaPages = pagePatterns().filter((x) => x.includes("[id]"));
  const cases: [string, () => string][] = [
    ["does not exist", () => "clzzzzzzzzzzzzzzzzzzzzzzz"],
    ["belongs to another user", () => pb.id],
  ];
  for (const [label, id] of cases) {
    it(`a persona that ${label} gives the not-found page on every persona page`, async () => {
      const failures: string[] = [];
      for (const pattern of personaPages) {
        const res = await a.client.get(fill(pattern, { ...ids, id: id() }));
        const ok = res.status === 404 && /could not be found|not found/i.test(res.text) && !res.text.includes(pb.name);
        if (!ok) failures.push(`${pattern} -> ${res.status}`);
      }
      assert.deepEqual(failures, []);
    });
  }

  it("a news edition of another persona is not found", async () => {
    const res = await b.client.get(`/dashboard/persona/${pb.id}/news/${ids.editionId}`);
    assert.equal(res.status, 404);
  });
});

describe("hygiene", () => {
  it("the server logged no errors while rendering everything", () => {
    const errors = h.serverLog.filter((line) => /⨯|Error:|unhandled/i.test(line) && !/Persona not found/.test(line));
    assert.deepEqual(errors, []);
    assertNothingLeftTheMachine(h);
  });

  it("FINDING: pages of a missing or foreign persona answer 404 without logging unhandled errors", () => {
    const noise = h.serverLog.filter((line) => /Persona not found/.test(line));
    assert.equal(noise.length, 0, `${noise.length} unhandled \"Persona not found\" errors were logged by page components`);
  });
});
