import type { PostingSettingsData } from "@/services/posting-settings/load";
import { PLATFORM_SPECS, type CaptionPlatform } from "./platforms";
import { splitList } from "./style";
import { findContrastFraming } from "./contrast";

const UNICODE_STYLED = /[\u{1D400}-\u{1D7FF}]/u;
const URL_PATTERN = /https?:\/\/|www\.|\b[a-z0-9-]+\.(com|net|org|io|co|ai|app|dev)\b/i;

export function wordCount(text: string) {
  return text.trim().split(/\s+/).filter(Boolean).length;
}

function escapeRegExp(text: string) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function findBannedWords(text: string, bannedWords: string) {
  return splitList(bannedWords).filter((word) =>
    new RegExp(`(?<![\\p{L}\\p{N}])${escapeRegExp(word)}(?![\\p{L}\\p{N}])`, "iu").test(text)
  );
}

// Twitter counts the hashtags as part of the post, so the length is measured on the final text.
export function postLength(caption: string, hashtags: string[]) {
  const tags = hashtags.map((tag) => `#${tag}`).join(" ");
  return tags ? `${caption}\n\n${tags}`.length : caption.length;
}

export function validateCaption(
  caption: string,
  hashtags: string[],
  platform: CaptionPlatform,
  settings: PostingSettingsData
) {
  const spec = PLATFORM_SPECS[platform];
  const problems: string[] = [];
  const words = wordCount(caption);
  if (spec.maxChars) {
    const length = postLength(caption, hashtags);
    if (length > spec.maxChars) {
      problems.push(`The post is ${length} characters including hashtags. Cut it to ${spec.maxChars} or fewer.`);
    }
  } else if (words < spec.minWords || words > spec.maxWords) {
    problems.push(`The caption has ${words} words. Rewrite it to ${spec.minWords}-${spec.maxWords} words.`);
  }
  if (hashtags.length < spec.minTags) {
    problems.push(`It has ${hashtags.length} hashtags. Include at least ${spec.minTags}.`);
  }
  const banned = findBannedWords(caption, settings.bannedWords);
  if (banned.length > 0) problems.push(`It uses forbidden words: ${banned.join(", ")}. Remove them.`);
  if (UNICODE_STYLED.test(caption)) problems.push("It contains Unicode bold or italic letters. Use plain text only.");
  const contrast = findContrastFraming(caption);
  if (contrast.length > 0) {
    problems.push(`It uses contrast framing (${contrast.join("; ")}). Rewrite those sentences to state only what something is.`);
  }
  if (!settings.allowCallToAction && URL_PATTERN.test(caption)) problems.push("It contains a URL. Remove it.");
  return problems;
}

// Same alphabet the post editor accepts, so a generated tag can always be re-saved.
export function normalizeHashtag(tag: string) {
  return tag.replace(/^#+/, "").replace(/[^A-Za-z0-9_]/g, "").toLowerCase().slice(0, 40);
}

export function mergeHashtags(generated: string[], settings: PostingSettingsData, platform: CaptionPlatform) {
  const always = Array.from(new Set(settings.alwaysHashtags.map(normalizeHashtag).filter(Boolean)));
  const room = Math.max(PLATFORM_SPECS[platform].maxTags - always.length, 0);
  const extra = generated.map(normalizeHashtag).filter((tag) => tag && !always.includes(tag));
  return [...always, ...Array.from(new Set(extra)).slice(0, room)];
}
