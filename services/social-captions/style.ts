import type { PersonaContext } from "@/services/content-generation";
import type { PostingSettingsData } from "@/services/posting-settings/load";
import { specLine, type CaptionPlatform } from "./platforms";

export type CaptionPromptInput = { persona: PersonaContext; settings: PostingSettingsData; platform: CaptionPlatform };

const SPELLING_NAMES: Record<string, string> = {
  "en-US": "American English",
  "en-GB": "British English",
  "en-AU": "Australian English",
  "en-CA": "Canadian English",
  "en-IN": "Indian English",
};

export function splitList(text: string) {
  return text.split(/[,\n]/).map((item) => item.trim()).filter(Boolean);
}

function section(title: string, lines: Array<string | false | null | undefined>) {
  const body = lines.filter((line): line is string => Boolean(line && line.trim())).join("\n");
  return body ? `${title}\n${body}` : "";
}

function companySection({ persona, settings }: CaptionPromptInput) {
  return section("COMPANY", [
    `Name: ${persona.name}`,
    persona.description,
    persona.contextSummary,
    persona.contentTopics.length > 0 && `Topics: ${persona.contentTopics.join(", ")}`,
    settings.brandContext,
  ]);
}

function voiceSection({ persona, settings }: CaptionPromptInput) {
  return section("AUDIENCE AND VOICE", [
    persona.userProfile && `Audience: ${persona.userProfile}`,
    persona.preferredTone && `Tone: ${persona.preferredTone}`,
    persona.formalityLevel && `Formality: ${persona.formalityLevel}`,
    persona.keyTraits.length > 0 && `Character traits: ${persona.keyTraits.join(", ")}`,
    ...(persona.generationGuidelines ?? []).map((guideline) => `- ${guideline}`),
    settings.voiceExamples &&
      `Examples of the voice. Learn the rhythm, stance and level of detail from them. Never copy their wording or reuse their ideas:\n${settings.voiceExamples}`,
  ]);
}

function ownerRulesSection({ settings }: CaptionPromptInput) {
  return section("RULES FROM THE OWNER (follow exactly)", [settings.brandRules]);
}

function hardRulesSection() {
  return section("HARD RULES", [
    "- Write only from the theme and the company facts above. Do not invent statistics, percentages, prices, named brands, customer stories, awards or results.",
    "- Do not claim anything about the writer's own past activity or habits. Speak in general, address the reader as \"you\", or paint a plausible generic scene.",
    "- Plain text only. Never use Unicode bold or italic letters.",
    "- No hashtags inside the caption text; they go in the hashtags field.",
    "- Do not describe the image literally and never say it is AI-generated.",
    "- Never use contrast framing. Do not write \"X is not Y\", \"it doesn't mean X, it means Y\", \"less about X, more about Y\" or \"not just X\". State only what something is.",
    "- Do not name a weekday as when the reader is reading. The post can go out on any day, so use \"a weekday afternoon\" or a similar generic scene.",
    "- Do not state specifics about how deals, contracts, charts, billing or regulations work unless the COMPANY section says so. Keep such claims general.",
    "- Every paragraph adds a new idea. Do not restate the previous paragraph, and avoid vague aphorisms and metaphors that need explaining. Use one question, at the end.",
  ]);
}

function policySection({ settings }: CaptionPromptInput) {
  const mentions = settings.allowServiceMentions
    ? "- You may mention the company's own services, but only those described in the COMPANY section. Never invent offers, prices or features."
    : "- Never mention the company's own products, services, tools, prices or offers, and never name the company in the caption text. The caption carries perspective only.";
  const action = settings.allowCallToAction
    ? "- At most one soft call to action. No URLs unless the owner gave one in the rules above."
    : "- No calls to action of any kind (no \"learn more\", \"book\", \"contact\", \"DM us\", \"link in bio\") and no URLs.";
  return section("POLICY", [mentions, action]);
}

function languageSection({ settings }: CaptionPromptInput) {
  const banned = splitList(settings.bannedWords);
  const spelling = SPELLING_NAMES[settings.spelling] ?? settings.spelling;
  return section("LANGUAGE", [
    spelling && `Use ${spelling} spelling and vocabulary (${settings.spelling}).`,
    banned.length > 0 && `Forbidden words and phrases: ${banned.join(", ")}.`,
  ]);
}

function outputSection({ platform, settings }: CaptionPromptInput) {
  const always = settings.alwaysHashtags.length > 0 ? ` Always include these hashtags: ${settings.alwaysHashtags.join(", ")}.` : "";
  return section("PLATFORM AND OUTPUT", [
    specLine(platform),
    `Separate paragraphs with a blank line.${always} Hashtags are lowercase, without the # symbol.`,
    'Reply with JSON only, no commentary: { "caption": "the caption text", "hashtags": ["tag", "tag"] }',
  ]);
}

export function buildCaptionSystem(input: CaptionPromptInput) {
  const intro = `You write social media captions for the company described below, for ${input.platform}.`;
  const sections = [
    companySection(input),
    voiceSection(input),
    ownerRulesSection(input),
    hardRulesSection(),
    policySection(input),
    languageSection(input),
    outputSection(input),
  ];
  return [intro, ...sections.filter(Boolean)].join("\n\n");
}
