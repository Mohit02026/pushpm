import assert from "node:assert/strict";
import { after, before, beforeEach, describe, it } from "node:test";
import { startHarness, prisma, type Harness, type TestPersona, type TestUser } from "./harness";
import { COMPANY_MARKERS } from "./fixtures";
import { assertNothingLeftTheMachine, setSettings } from "./helpers";
import { makeCaption, type Responder } from "./fakes/anthropic";
import { randomWords } from "./fakes/util";

const PLATFORMS = ["instagram", "facebook", "linkedin", "twitter"] as const;
const COST = 5;

let h: Harness;
let u: TestUser;
let opto: TestPersona;
let bakery: TestPersona;

before(async () => {
  h = await startHarness();
  u = await h.newUser("captions");
  opto = await h.newPersona(u, "optometry");
  bakery = await h.newPersona(u, "bakery");
});

beforeEach(async () => {
  h.resetFakes();
  await h.setCredits(u.id, 1000);
});

after(async () => {
  await h?.stop();
});

const gen = (persona: TestPersona, body: Record<string, unknown>) => u.client.post(`/api/personas/${persona.id}/social-posts`, body);
const reply = (value: unknown): Responder => () => ({ json: value });
const words = (n: number) => randomWords(n).join(" ");

function composed(post: { hook: string; body: string; hashtags: string[] }) {
  const tags = post.hashtags.map((t) => `#${t}`).join(" ");
  return [post.hook, post.body, tags].filter(Boolean).join("\n\n");
}

describe("the fakes are really what the app talks to", () => {
  it("a generation reaches the fake Anthropic server with the fake key and nothing else", async () => {
    assert.equal(h.anthropic.count(), 0);
    const res = await gen(bakery, { platform: "facebook" });
    assert.equal(res.status, 201, res.text);
    assert.equal(h.anthropic.count("caption"), 1, "the fake LLM saw no request");
    assert.equal(h.anthropic.requests[0].apiKey, "fake");
    assert.match(h.anthropic.requests[0].model, /haiku/i);
    assertNothingLeftTheMachine(h);
  });
});

describe("prompts carry only the requesting company's data", () => {
  for (const company of ["optometry", "bakery"] as const) {
    for (const platform of PLATFORMS) {
      it(`${company} / ${platform}: own data in, other company out, limits honoured`, async () => {
        const persona = company === "optometry" ? opto : bakery;
        const markers = COMPANY_MARKERS[company];
        const res = await gen(persona, { platform });
        assert.equal(res.status, 201, res.text);
        const request = h.anthropic.of("caption")[0];
        assert.match(request.system, markers.own);
        assert.doesNotMatch(request.system, markers.foreign, "the other company's data leaked into the prompt");
        assert.doesNotMatch(request.user, markers.foreign);
        assert.match(request.system, new RegExp(`for ${platform}\\.`));
        assert.equal(request.platform, platform);

        const post = res.json();
        assert.equal(post.platform, platform);
        assert.equal(post.status, "pending");
        assert.equal(await h.credits(u.id), 1000 - COST);
        const always = company === "optometry" ? ["independentoptometry", "optiopto"] : ["freshbaked", "maplestreet"];
        for (const tag of always) assert.ok(post.hashtags.includes(tag), `${tag} missing from ${post.hashtags}`);
        assert.ok(post.hashtags.every((t: string) => t === t.toLowerCase() && !t.startsWith("#")));
        if (platform === "twitter") {
          assert.ok(composed(post).length <= 280, `twitter post is ${composed(post).length} characters`);
        } else {
          assert.ok(post.hook.length > 0 && post.body.length > 0, "caption should split into hook and body");
        }
        const stored = await prisma.socialPost.findUniqueOrThrow({ where: { id: post.id } });
        assert.equal(stored.personaId, persona.id);
      });
    }
  }

  it("voice examples and brand rules of each company appear only in its own prompt", async () => {
    await gen(opto, { platform: "facebook" });
    await gen(bakery, { platform: "facebook" });
    const [o, b] = h.anthropic.of("caption");
    assert.match(o.system, /frame vendors/);
    assert.match(o.system, /practitioner-to-practitioner/);
    assert.match(b.system, /The starter doesn't care/);
    assert.match(b.system, /Forbidden words and phrases: cheap, discount, artisanal/);
    assert.doesNotMatch(b.system, /practitioner-to-practitioner|frame vendors/);
    assert.doesNotMatch(o.system, /The starter doesn't care|artisanal/);
  });

  it("the spelling, hard rules and output instructions are present", async () => {
    await gen(opto, { platform: "instagram" });
    const { system } = h.anthropic.of("caption")[0];
    assert.match(system, /American English/);
    assert.match(system, /Do not invent statistics/);
    assert.match(system, /Never use Unicode bold or italic/);
    assert.match(system, /instagram: 110 to 170 words, 5 to 7 hashtags/);
    assert.match(system, /Reply with JSON only/);
    assert.match(system, /Always include these hashtags: independentoptometry, optiopto/);
  });
});

describe("policy toggles change the prompt", () => {
  it("allowCallToAction and allowServiceMentions are reflected, and flip back", async () => {
    await gen(opto, { platform: "facebook" });
    let system = h.anthropic.of("caption").at(-1)!.system;
    assert.match(system, /Never mention the company's own products/);
    assert.match(system, /No calls to action of any kind/);

    await setSettings(u, opto, { allowCallToAction: true, allowServiceMentions: true });
    await gen(opto, { platform: "facebook" });
    system = h.anthropic.of("caption").at(-1)!.system;
    assert.match(system, /You may mention the company's own services/);
    assert.match(system, /At most one soft call to action/);
    assert.doesNotMatch(system, /No calls to action of any kind/);

    await setSettings(u, opto, { allowCallToAction: false, allowServiceMentions: false });
    await gen(opto, { platform: "facebook" });
    system = h.anthropic.of("caption").at(-1)!.system;
    assert.match(system, /No calls to action of any kind/);
  });

  it("a URL is retried away when calls to action are off and accepted when they are on", async () => {
    const withUrl = (c: ReturnType<typeof makeCaption>) => ({ ...c, caption: `${c.caption}\n\nSee https://example.com/now` });
    h.anthropic.captionQueue.push(reply(withUrl(makeCaption("facebook"))));
    const off = await gen(opto, { platform: "facebook" });
    assert.equal(off.status, 201);
    assert.equal(h.anthropic.count("caption"), 2, "a caption with a URL should be rejected once");
    assert.ok(!/example\.com/.test(off.json().body), "the URL survived into the stored post");

    h.resetFakes();
    h.anthropic.captionQueue.push(reply(withUrl(makeCaption("facebook"))));
    const on = await gen(bakery, { platform: "facebook" });
    assert.equal(on.status, 201);
    assert.equal(h.anthropic.count("caption"), 1, "calls to action are allowed for the bakery");
    assert.match(on.json().body, /example\.com/);
  });
});

describe("drafts that break the rules are retried", () => {
  it("a banned word and then Unicode bold trigger retries, and the final text is clean", async () => {
    const bad1 = makeCaption("instagram");
    bad1.caption = bad1.caption.replace(/^\S+/, "leverage");
    const bad2 = makeCaption("instagram");
    bad2.caption = bad2.caption.replace(/^\S+/, "𝗕𝗼𝗹𝗱𝘁𝗲𝘅𝘁");
    h.anthropic.captionQueue.push(reply(bad1), reply(bad2));
    const res = await gen(opto, { platform: "instagram" });
    assert.equal(res.status, 201, res.text);
    const requests = h.anthropic.of("caption");
    assert.equal(requests.length, 3);
    assert.match(requests[1].user, /forbidden words: leverage/);
    assert.match(requests[2].user, /Unicode bold or italic/);
    const text = composed(res.json());
    assert.doesNotMatch(text, /leverage/i);
    assert.doesNotMatch(text, /[\u{1D400}-\u{1D7FF}]/u);
    assert.equal(await h.credits(u.id), 1000 - COST, "retries must not be charged again");
  });

  it("banned words match whole words only and ignore case", async () => {
    const sneaky = makeCaption("facebook");
    sneaky.caption = sneaky.caption.replace(/^\S+/, "Utilize");
    h.anthropic.captionQueue.push(reply(sneaky));
    await gen(opto, { platform: "facebook" });
    assert.equal(h.anthropic.count("caption"), 2, "a capitalised banned word should be caught");

    h.resetFakes();
    const innocent = makeCaption("facebook");
    innocent.caption = innocent.caption.replace(/^\S+/, "Unlocked");
    h.anthropic.captionQueue.push(reply(innocent));
    await gen(opto, { platform: "facebook" });
    assert.equal(h.anthropic.count("caption"), 1, "'unlocked' is not the banned word 'unlock'");
  });

  it("a twitter draft over 280 characters including hashtags is retried until it fits", async () => {
    const long = { caption: `${words(8)}.\n\n${words(40)}.`, hashtags: ["focus"] };
    const justOver = { caption: `${words(60)}`.slice(0, 276).padEnd(276, "a"), hashtags: ["focus", "craft"] };
    h.anthropic.captionQueue.push(reply(long), reply(justOver));
    const res = await gen(bakery, { platform: "twitter" });
    assert.equal(res.status, 201, res.text);
    assert.equal(h.anthropic.count("caption"), 3);
    assert.ok(composed(res.json()).length <= 280, `final length ${composed(res.json()).length}`);
  });

  it("an instagram draft with too few words is retried", async () => {
    h.anthropic.captionQueue.push(reply({ caption: `${words(10)}.\n\n${words(15)}.`, hashtags: ["a1"] }));
    const res = await gen(bakery, { platform: "instagram" });
    assert.equal(res.status, 201);
    assert.equal(h.anthropic.count("caption"), 2);
    assert.match(h.anthropic.of("caption")[1].user, /words\. Rewrite it to 110-170 words/);
  });

  it("three bad drafts give a 502, no post and a full refund", async () => {
    const bad = () => {
      const c = makeCaption("facebook");
      c.caption = c.caption.replace(/^\S+/, "synergy");
      return reply(c);
    };
    const postsBefore = await prisma.socialPost.count({ where: { personaId: opto.id } });
    h.anthropic.captionQueue.push(bad(), bad(), bad(), bad());
    const res = await gen(opto, { platform: "facebook" });
    assert.equal(res.status, 502, res.text);
    assert.equal(h.anthropic.count("caption"), 3, "exactly three attempts");
    assert.equal(await h.credits(u.id), 1000);
    assert.equal(await prisma.socialPost.count({ where: { personaId: opto.id } }), postsBefore);
    assert.doesNotMatch(res.text, /synergy|Anthropic|api/i, "the error should be generic");
  });
});

describe("hashtags", () => {
  it("are lowercased, deduplicated, stripped of # and capped for the platform", async () => {
    h.anthropic.captionQueue.push(reply({ ...makeCaption("instagram"), hashtags: ["#Alpha", " Beta ", "beta", "Gam Ma", "d1", "d2", "d3", "d4", "d5", "d6", "OptiOpto"] }));
    const res = await gen(opto, { platform: "instagram" });
    const tags: string[] = res.json().hashtags;
    assert.deepEqual(tags.slice(0, 2), ["independentoptometry", "optiopto"]);
    assert.equal(new Set(tags).size, tags.length);
    assert.ok(tags.length <= 7, `instagram allows at most 7 tags, got ${tags.length}`);
    assert.ok(tags.every((t) => t === t.toLowerCase() && !t.includes("#") && !t.includes(" ")));
  });

  it("FINDING: model hashtags with punctuation are cleaned to characters that survive editing and publishing", async () => {
    h.anthropic.captionQueue.push(reply({ ...makeCaption("facebook"), hashtags: ["best-practice", "tip!", "café"] }));
    const res = await gen(bakery, { platform: "facebook" });
    const post = res.json();
    const edit = await u.client.patch(`/api/personas/${bakery.id}/social-posts/${post.id}`, { hashtags: post.hashtags });
    assert.equal(edit.status, 200, `re-saving the generated hashtags ${JSON.stringify(post.hashtags)} fails validation: ${edit.text}`);
  });

  it("FINDING: an instagram post reaches the 5-tag minimum the prompt promises", async () => {
    h.anthropic.captionQueue.push(reply({ ...makeCaption("instagram"), hashtags: [] }));
    const res = await gen(opto, { platform: "instagram" });
    assert.ok(res.json().hashtags.length >= 5, `only ${res.json().hashtags.length} hashtags: ${res.json().hashtags}`);
  });
});

describe("themes and images", () => {
  it("an explicit theme is sent; otherwise a persona topic is used", async () => {
    await gen(bakery, { platform: "facebook", theme: "Why the oven needs a Monday off" });
    assert.match(h.anthropic.of("caption")[0].user, /Theme: Why the oven needs a Monday off/);
    await gen(bakery, { platform: "facebook" });
    assert.match(h.anthropic.of("caption")[1].user, /Theme: (sourdough starters|seasonal pies|early mornings in the bakery)/);
  });

  it("the attached image's alt text is passed as context, from the persona's own gallery only", async () => {
    const asset = await prisma.mediaAsset.create({
      data: { personaId: bakery.id, url: "/api/files/x/none.png", source: "ai", width: 1, height: 1, altText: "A cooling rack of loaves" },
    });
    const res = await gen(bakery, { platform: "facebook", mediaAssetId: asset.id });
    assert.equal(res.status, 201);
    assert.match(h.anthropic.of("caption")[0].user, /Image \(for context only\): A cooling rack of loaves/);
    assert.equal(res.json().mediaUrl, asset.url);

    const foreign = await gen(opto, { platform: "facebook", mediaAssetId: asset.id });
    assert.equal(foreign.status, 404, "another persona's image id must not be usable");
  });
});

describe("credits", () => {
  it("are charged once per generation and refunded when the model fails", async () => {
    const postsBefore = await prisma.socialPost.count({ where: { personaId: bakery.id } });
    h.anthropic.captionQueue.push(() => ({ status: 500 }));
    const failed = await gen(bakery, { platform: "facebook" });
    assert.equal(failed.status, 502);
    assert.equal(await h.credits(u.id), 1000);
    assert.equal(await prisma.socialPost.count({ where: { personaId: bakery.id } }), postsBefore);

    h.anthropic.captionQueue.push(() => ({ text: "I cannot help with that." }));
    assert.equal((await gen(bakery, { platform: "facebook" })).status, 502);
    h.anthropic.captionQueue.push(() => ({ text: "{ not json" }));
    assert.equal((await gen(bakery, { platform: "facebook" })).status, 502);
    h.anthropic.captionQueue.push(reply({ caption: "short", hashtags: [] }));
    assert.equal((await gen(bakery, { platform: "facebook" })).status, 502);
    h.anthropic.captionQueue.push(reply({ nothing: true }));
    assert.equal((await gen(bakery, { platform: "facebook" })).status, 502);
    assert.equal(await h.credits(u.id), 1000, "every failed generation must be refunded");

    assert.equal((await gen(bakery, { platform: "facebook" })).status, 201);
    assert.equal(await h.credits(u.id), 1000 - COST);
  });

  it("an error from the model never reaches the client", async () => {
    h.anthropic.captionQueue.push(() => ({ status: 500 }));
    const res = await gen(bakery, { platform: "facebook" });
    assert.deepEqual(res.json(), { error: "Caption generation failed, try again" });
  });

  it("insufficient credits answer 402 before the model is called", async () => {
    await h.setCredits(u.id, COST - 1);
    const postsBefore = await prisma.socialPost.count({ where: { personaId: bakery.id } });
    const res = await gen(bakery, { platform: "facebook" });
    assert.equal(res.status, 402);
    assert.match(res.json().error, /Not enough credits/);
    assert.equal(h.anthropic.count(), 0, "the model was called without credits");
    assert.equal(await h.credits(u.id), COST - 1);
    assert.equal(await prisma.socialPost.count({ where: { personaId: bakery.id } }), postsBefore);
  });

  it("exactly enough credits succeeds once and leaves zero", async () => {
    await h.setCredits(u.id, COST);
    assert.equal((await gen(bakery, { platform: "facebook" })).status, 201);
    assert.equal(await h.credits(u.id), 0);
    assert.equal((await gen(bakery, { platform: "facebook" })).status, 402);
    assert.equal(h.anthropic.count("caption"), 1);
  });

  it("all four platforms at once cost four generations; a mid-way failure only charges what was made", async () => {
    const all = await gen(bakery, {});
    assert.equal(all.status, 201, all.text);
    assert.deepEqual(all.json().map((p: { platform: string }) => p.platform).sort(), [...PLATFORMS].sort());
    assert.equal(await h.credits(u.id), 1000 - 4 * COST);
    assert.equal(h.anthropic.count("caption"), 4);

    h.resetFakes();
    await h.setCredits(u.id, 1000);
    await prisma.socialPost.deleteMany({ where: { personaId: bakery.id } });
    h.anthropic.captionQueue.push(() => undefined, () => undefined, () => ({ status: 500 }));
    const partial = await gen(bakery, {});
    assert.equal(partial.status, 502);
    const made = await prisma.socialPost.count({ where: { personaId: bakery.id } });
    assert.equal(made, 2, "the first two platforms are kept");
    assert.equal(await h.credits(u.id), 1000 - made * COST, "credits must match the posts that exist");
  });
});

describe("repeat protection", () => {
  async function remember(personaId: string, caption: string) {
    await prisma.imageFingerprint.create({
      data: { personaId, source: "posted", hash: "ffffffffffffffff", caption, platform: "facebook", usedAt: new Date(Date.now() - 10 * 86_400_000) },
    });
  }

  it("a draft that repeats a past caption is regenerated once with the reason", async () => {
    const old = makeCaption("facebook");
    await remember(bakery.id, old.caption);
    h.anthropic.captionQueue.push(reply(old));
    const res = await gen(bakery, { platform: "facebook" });
    assert.equal(res.status, 201);
    assert.equal(h.anthropic.count("caption"), 2);
    assert.match(h.anthropic.of("caption")[1].user, /Your last draft was rejected: caption too close to/);
    assert.equal(res.json().repeatFlag, null);
    assert.notEqual(res.json().hook, old.caption.split("\n\n")[0]);
    assert.equal(await h.credits(u.id), 1000 - COST);
  });

  it("a second repeat is kept and flagged for a person", async () => {
    const old = makeCaption("facebook");
    await remember(bakery.id, old.caption);
    h.anthropic.captionQueue.push(reply(old), reply(old));
    const res = await gen(bakery, { platform: "facebook" });
    assert.equal(res.status, 201);
    assert.equal(h.anthropic.count("caption"), 2, "only one regeneration");
    assert.equal(res.json().repeatFlag, "duplicate");
  });

  it("another company's past captions are not consulted", async () => {
    const old = makeCaption("facebook");
    await remember(opto.id, old.caption);
    h.anthropic.captionQueue.push(reply(old));
    const res = await gen(bakery, { platform: "facebook" });
    assert.equal(h.anthropic.count("caption"), 1);
    assert.equal(res.json().repeatFlag, null);
  });
});

describe("hygiene", () => {
  it("nothing left the machine", () => {
    assertNothingLeftTheMachine(h);
  });
});
