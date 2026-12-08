export const CAPTION_PLATFORMS = ["instagram", "facebook", "linkedin", "twitter"] as const;
export type CaptionPlatform = (typeof CAPTION_PLATFORMS)[number];

export type PlatformSpec = {
  minWords: number;
  maxWords: number;
  // Twitter counts hashtags against the post, so its limit covers caption plus hashtags.
  maxChars: number | null;
  minTags: number;
  maxTags: number;
  note: string;
};

export const PLATFORM_SPECS: Record<CaptionPlatform, PlatformSpec> = {
  instagram: { minWords: 110, maxWords: 170, maxChars: null, minTags: 5, maxTags: 7, note: "Instagram caption with a strong first line." },
  facebook: { minWords: 50, maxWords: 100, maxChars: null, minTags: 3, maxTags: 5, note: "Facebook post, conversational." },
  linkedin: { minWords: 90, maxWords: 180, maxChars: null, minTags: 3, maxTags: 5, note: "LinkedIn post written for practice owners and eye care professionals. Text-first: a sharp opening line, short paragraphs, an optional numbered framework, one closing question. No image needed." },
  twitter: { minWords: 1, maxWords: 280, maxChars: 280, minTags: 1, maxTags: 2, note: "A single punchy post." },
};

export function isCaptionPlatform(value: string): value is CaptionPlatform {
  return (CAPTION_PLATFORMS as readonly string[]).includes(value);
}

export function specLine(platform: CaptionPlatform) {
  const spec = PLATFORM_SPECS[platform];
  const tags = spec.minTags === spec.maxTags ? `${spec.maxTags}` : `${spec.minTags} to ${spec.maxTags}`;
  if (spec.maxChars) {
    return `${platform}: at most ${spec.maxChars} characters INCLUDING the hashtags (each hashtag counts with its # and a space), ${tags} hashtags. ${spec.note}`;
  }
  return `${platform}: ${spec.minWords} to ${spec.maxWords} words, ${tags} hashtags. ${spec.note}`;
}
