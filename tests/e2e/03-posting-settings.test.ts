import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { startHarness, prisma, type Harness, type TestPersona, type TestUser } from "./harness";
import { assertGenericError, assertNothingLeftTheMachine } from "./helpers";
import { fullSettingsBody } from "./fixtures";

let h: Harness;
let u: TestUser;
let p: TestPersona;
let url = "";

before(async () => {
  h = await startHarness();
  u = await h.newUser("settings");
  const res = await u.client.post("/api/personas", {
    name: "Settings Co 123",
    description: "Sells kettles.",
    contextSummary: "We sell hand made kettles.",
    userProfile: "Tea lovers.",
    keyTraits: [],
    primaryInterests: [],
    professionalSkills: [],
    personalInterests: [],
    learningAreas: [],
    contentTopics: ["tea", "kettles"],
    contentFormats: [],
    generationGuidelines: [],
    preferredTone: "friendly",
    detailLevel: "balanced",
    formalityLevel: "casual",
    contentComplexity: "beginner",
  });
  p = { id: res.json().id, name: res.json().name, kind: "bakery" };
  url = `/api/personas/${p.id}/posting-settings`;
});

after(async () => {
  await h?.stop();
});

describe("defaults and suggestions", () => {
  it("a persona without saved settings returns the documented defaults", async () => {
    const res = await u.client.get(url);
    assert.equal(res.status, 200);
    const { settings } = res.json();
    assert.equal(settings.timezone, "America/New_York");
    assert.deepEqual(settings.slots, []);
    assert.deepEqual(settings.alwaysHashtags, []);
    assert.deepEqual(settings.palette, []);
    assert.equal(settings.spelling, "en-US");
    assert.equal(settings.allowCallToAction, false);
    assert.equal(settings.allowServiceMentions, false);
  });

  it("suggestions fill only the empty fields and restate the persona", async () => {
    const res = await u.client.get(url);
    const { suggestions } = res.json();
    assert.match(suggestions.brandContext, /Sells kettles/);
    assert.match(suggestions.brandContext, /hand made kettles/);
    assert.match(suggestions.brandContext, /Topics: tea, kettles/);
    assert.deepEqual(suggestions.alwaysHashtags, ["settingsco123"]);
    assert.equal(Object.keys(suggestions).sort().join(), "alwaysHashtags,brandContext");
  });

  it("suggestions never appear for fields that already hold a value, and GET never saves them", async () => {
    await u.client.put(url, { ...fullSettingsBody(), brandContext: "Mine.", alwaysHashtags: [] });
    let res = await u.client.get(url);
    assert.equal(res.json().suggestions.brandContext, undefined);
    assert.ok(res.json().suggestions.alwaysHashtags, "empty hashtags should still get a suggestion");
    await u.client.put(url, { ...fullSettingsBody(), brandContext: "Mine.", alwaysHashtags: ["kept"] });
    res = await u.client.get(url);
    assert.deepEqual(res.json().suggestions, {});
    assert.equal(res.json().settings.brandContext, "Mine.");
    await u.client.put(url, { ...fullSettingsBody(), brandContext: "   ", alwaysHashtags: ["kept"] });
    res = await u.client.get(url);
    assert.ok(res.json().suggestions.brandContext, "a whitespace-only context counts as empty");
  });
});

describe("save and reload", () => {
  it("every field survives a save and a reload, with normalisation applied", async () => {
    const body = fullSettingsBody();
    const put = await u.client.put(url, body);
    assert.equal(put.status, 200, put.text);
    const expected = {
      ...body,
      alwaysHashtags: ["alpha", "beta_2", "gamma"],
      palette: [
        { color: "#AABBCC", weight: 0.9 },
        { color: "#112233", weight: 0.05 },
      ],
    };
    assert.deepEqual(put.json().settings, expected, "the PUT response differs from what is stored");
    const get = (await u.client.get(url)).json().settings;
    assert.deepEqual(get, expected);
    const row = await prisma.postingSettings.findUniqueOrThrow({ where: { personaId: p.id } });
    assert.equal(row.timezone, "Europe/Berlin");
    assert.equal(row.spelling, "en-GB");
    assert.equal(row.allowCallToAction, true);
    assert.equal(row.allowServiceMentions, true);
  });

  it("every individual field can be changed on its own and is reloaded exactly", async () => {
    const base = (await u.client.get(url)).json().settings;
    const changes: Record<string, unknown> = {
      timezone: "Asia/Tokyo",
      slots: [{ day: 2, time: "10:10", platform: "linkedin" }],
      brandContext: "changed context",
      voiceExamples: "changed voice",
      brandRules: "changed rules",
      bannedWords: "x, y",
      alwaysHashtags: ["one"],
      spelling: "en-AU",
      allowServiceMentions: false,
      allowCallToAction: false,
      imageStyle: "changed style",
      visualAnchors: "changed anchors",
      imageAvoid: "changed avoid",
      palette: [{ color: "#FF00FF", weight: 1 }],
      sceneLibrary: "changed scenes",
    };
    for (const [field, value] of Object.entries(changes)) {
      const put = await u.client.put(url, { ...base, [field]: value });
      assert.equal(put.status, 200, `${field}: ${put.text}`);
      const reloaded = (await u.client.get(url)).json().settings;
      assert.deepEqual(reloaded[field], value, `${field} did not round trip`);
      for (const other of Object.keys(base).filter((k) => k !== field)) {
        assert.deepEqual(reloaded[other], base[other], `saving ${field} changed ${other}`);
      }
    }
  });

  it("empty text, no slots and no palette are valid and clear the saved values", async () => {
    const cleared = {
      ...fullSettingsBody(),
      slots: [],
      palette: [],
      alwaysHashtags: [],
      brandContext: "",
      voiceExamples: "",
      brandRules: "",
      bannedWords: "",
      imageStyle: "",
      visualAnchors: "",
      imageAvoid: "",
      sceneLibrary: "",
    };
    assert.equal((await u.client.put(url, cleared)).status, 200);
    assert.deepEqual((await u.client.get(url)).json().settings, cleared);
  });

  it("limits are inclusive: maximum slots, hashtags, palette and text lengths are accepted", async () => {
    const days = [0, 1, 2, 3, 4, 5, 6];
    const slots = days.flatMap((day) => [
      { day, time: "08:00", platform: "instagram" },
      { day, time: "09:00", platform: "facebook" },
    ]);
    const body = {
      ...fullSettingsBody(),
      slots,
      alwaysHashtags: Array.from({ length: 10 }, (_, i) => `tag${i}`),
      palette: ["#000001", "#000002", "#000003", "#000004", "#000005"].map((color) => ({ color, weight: 0.5 })),
      brandContext: "a".repeat(3000),
      brandRules: "b".repeat(3000),
      bannedWords: "c".repeat(500),
      imageStyle: "d".repeat(2000),
      visualAnchors: "e".repeat(600),
      imageAvoid: "f".repeat(800),
      sceneLibrary: "g".repeat(3000),
      voiceExamples: "h".repeat(3000),
    };
    const put = await u.client.put(url, body);
    assert.equal(put.status, 200, put.text);
    assert.deepEqual((await u.client.get(url)).json().settings, body);
  });

  it("two saves in a row keep one row per persona", async () => {
    await u.client.put(url, fullSettingsBody());
    await u.client.put(url, fullSettingsBody());
    assert.equal(await prisma.postingSettings.count({ where: { personaId: p.id } }), 1);
  });

  it("text with unicode, emoji and markup is stored verbatim", async () => {
    const tricky = "Café 日本語 😀 <script>alert(1)</script> \"quotes\" 'single' \\ backslash\nnew line";
    const put = await u.client.put(url, { ...fullSettingsBody(), brandRules: tricky });
    assert.equal(put.status, 200);
    assert.equal((await u.client.get(url)).json().settings.brandRules, tricky);
  });
});

describe("invalid values are rejected and change nothing", () => {
  it("rejects each invalid value with a generic 400", async () => {
    const good = fullSettingsBody();
    await u.client.put(url, good);
    const before = (await u.client.get(url)).json().settings;
    const slot = { day: 1, time: "09:00", platform: "instagram" };
    const bad: [string, Record<string, unknown>][] = [
      ["timezone", { timezone: "Not/AZone" }],
      ["empty timezone", { timezone: "" }],
      ["time 9:00", { slots: [{ ...slot, time: "9:00" }] }],
      ["time 12:60", { slots: [{ ...slot, time: "12:60" }] }],
      ["day -1", { slots: [{ ...slot, day: -1 }] }],
      ["day 1.5", { slots: [{ ...slot, day: 1.5 }] }],
      ["duplicate slot", { slots: [slot, slot] }],
      ["hashtag with #", { alwaysHashtags: ["#tag"] }],
      ["hashtag empty", { alwaysHashtags: [""] }],
      ["palette duplicate", { palette: [{ color: "#112233", weight: 0.5 }, { color: "#112233", weight: 0.4 }] }],
      ["palette 6 colours", { palette: Array.from({ length: 6 }, (_, i) => ({ color: `#00000${i}`, weight: 0.5 })) }],
      ["palette weight 1.01", { palette: [{ color: "#112233", weight: 1.01 }] }],
      ["palette weight negative", { palette: [{ color: "#112233", weight: -1 }] }],
      ["palette short hex", { palette: [{ color: "#123", weight: 0.5 }] }],
      ["spelling en-IN", { spelling: "en-IN" }],
      ["allowCallToAction null", { allowCallToAction: null }],
      ["visualAnchors too long", { visualAnchors: "x".repeat(601) }],
    ];
    const failures: string[] = [];
    for (const [name, patch] of bad) {
      const res = await u.client.put(url, { ...good, ...patch });
      try {
        assertGenericError(res, [400], name);
      } catch (err) {
        failures.push((err as Error).message);
      }
    }
    assert.deepEqual(failures, []);
    assert.deepEqual((await u.client.get(url)).json().settings, before, "a rejected save modified the stored settings");
  });

  it("a missing field is rejected: the form must send the whole object", async () => {
    const { palette, ...rest } = fullSettingsBody();
    void palette;
    assertGenericError(await u.client.put(url, rest), [400], "missing palette");
  });
});

describe("hygiene", () => {
  it("nothing left the machine", () => {
    assertNothingLeftTheMachine(h);
  });
});
