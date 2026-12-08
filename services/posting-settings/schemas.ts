import { z } from "zod";

export const platformOptions = ["instagram", "facebook", "linkedin"] as const;
export const MAX_SLOTS = 14;

function isValidTimeZone(value: string) {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: value });
    return true;
  } catch {
    return false;
  }
}

export const slotSchema = z
  .object({
    day: z.number().int().min(0).max(6),
    time: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Time must be HH:MM (24 hour)"),
    platform: z.enum(platformOptions),
  })
  .strict();

export const spellingOptions = ["en-US", "en-GB", "en-CA", "en-AU"] as const;
export const MAX_HASHTAGS = 10;
export const MAX_PALETTE = 5;

export const LIMITS = {
  brandContext: 3000,
  voiceExamples: 3000,
  brandRules: 3000,
  bannedWords: 500,
  imageStyle: 2000,
  visualAnchors: 600,
  imageAvoid: 800,
  sceneLibrary: 3000,
} as const;

const text = (max: number, message: string) => z.string().max(max, message);

const hashtagsSchema = z
  .array(z.string().regex(/^[A-Za-z0-9_]{1,40}$/, "Hashtags use letters, numbers and underscores only (max 40)"))
  .max(MAX_HASHTAGS, `At most ${MAX_HASHTAGS} hashtags`)
  .transform((tags) => [...new Set(tags.map((tag) => tag.toLowerCase()))]);

export const paletteColorSchema = z
  .object({
    color: z.string().regex(/^#[0-9A-Fa-f]{6}$/, "Colors must be #RRGGBB").transform((c) => c.toUpperCase()),
    weight: z.number().min(0.05, "Weight must be between 0.05 and 1").max(1, "Weight must be between 0.05 and 1"),
  })
  .strict();

const paletteSchema = z
  .array(paletteColorSchema)
  .max(MAX_PALETTE, `At most ${MAX_PALETTE} colors`)
  .superRefine((colors, ctx) => {
    const unique = new Set(colors.map((c) => c.color));
    if (unique.size !== colors.length) ctx.addIssue({ code: "custom", message: "Duplicate color" });
  });

export const postingSettingsSchema = z
  .object({
    timezone: z.string().trim().refine(isValidTimeZone, "Invalid time zone"),
    slots: z
      .array(slotSchema)
      .max(MAX_SLOTS, `At most ${MAX_SLOTS} slots`)
      .superRefine((slots, ctx) => {
        const seen = new Set<string>();
        for (const slot of slots) {
          const key = `${slot.day}|${slot.time}|${slot.platform}`;
          if (seen.has(key)) {
            ctx.addIssue({ code: "custom", message: "Duplicate slot" });
            return;
          }
          seen.add(key);
        }
      }),
    brandContext: text(LIMITS.brandContext, "Brand context is too long"),
    voiceExamples: text(LIMITS.voiceExamples, "Voice examples are too long"),
    brandRules: text(LIMITS.brandRules, "Brand rules are too long"),
    bannedWords: text(LIMITS.bannedWords, "Banned words are too long"),
    alwaysHashtags: hashtagsSchema,
    spelling: z.enum(spellingOptions),
    allowServiceMentions: z.boolean(),
    allowCallToAction: z.boolean(),
    imageStyle: text(LIMITS.imageStyle, "Image style notes are too long"),
    visualAnchors: text(LIMITS.visualAnchors, "Visual anchors are too long"),
    imageAvoid: text(LIMITS.imageAvoid, "Things to avoid are too long"),
    palette: paletteSchema,
    sceneLibrary: text(LIMITS.sceneLibrary, "Scene library is too long"),
  })
  .strict();

export type Slot = z.infer<typeof slotSchema>;
export type PostingSettingsInput = z.infer<typeof postingSettingsSchema>;
export type PaletteEntry = z.infer<typeof paletteColorSchema>;
