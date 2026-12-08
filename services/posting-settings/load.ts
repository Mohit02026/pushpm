import { prisma } from "@/lib/prisma";

export type PaletteColor = { color: string; weight: number };
export type PostingSlot = { day: number; time: string; platform: string };

// Everything the caption and image generators need to sound and look like one company.
export type PostingSettingsData = {
  timezone: string;
  slots: PostingSlot[];
  brandRules: string;
  imageStyle: string;
  brandContext: string;
  voiceExamples: string;
  allowServiceMentions: boolean;
  allowCallToAction: boolean;
  alwaysHashtags: string[];
  bannedWords: string;
  spelling: string;
  visualAnchors: string;
  imageAvoid: string;
  palette: PaletteColor[];
  sceneLibrary: string;
};

export const EMPTY_POSTING_SETTINGS: PostingSettingsData = {
  timezone: "America/New_York",
  slots: [],
  brandRules: "",
  imageStyle: "",
  brandContext: "",
  voiceExamples: "",
  allowServiceMentions: false,
  allowCallToAction: false,
  alwaysHashtags: [],
  bannedWords: "",
  spelling: "en-US",
  visualAnchors: "",
  imageAvoid: "",
  palette: [],
  sceneLibrary: "",
};

function asList<T>(value: unknown, keep: (item: unknown) => item is T): T[] {
  return Array.isArray(value) ? value.filter(keep) : [];
}

const isString = (item: unknown): item is string => typeof item === "string";
const isPalette = (item: unknown): item is PaletteColor =>
  typeof item === "object" && item !== null && typeof (item as PaletteColor).color === "string" && typeof (item as PaletteColor).weight === "number";
const isSlot = (item: unknown): item is PostingSlot =>
  typeof item === "object" && item !== null && typeof (item as PostingSlot).day === "number" && typeof (item as PostingSlot).time === "string";

// Internal read for generators: no ownership check, so callers must already have verified the persona.
export async function loadPostingSettings(personaId: string): Promise<PostingSettingsData> {
  const row = await prisma.postingSettings.findUnique({ where: { personaId } });
  if (!row) return EMPTY_POSTING_SETTINGS;
  return {
    timezone: row.timezone,
    slots: asList(row.slots, isSlot),
    brandRules: row.brandRules,
    imageStyle: row.imageStyle,
    brandContext: row.brandContext,
    voiceExamples: row.voiceExamples,
    allowServiceMentions: row.allowServiceMentions,
    allowCallToAction: row.allowCallToAction,
    alwaysHashtags: asList(row.alwaysHashtags, isString),
    bannedWords: row.bannedWords,
    spelling: row.spelling,
    visualAnchors: row.visualAnchors,
    imageAvoid: row.imageAvoid,
    palette: asList(row.palette, isPalette),
    sceneLibrary: row.sceneLibrary,
  };
}
