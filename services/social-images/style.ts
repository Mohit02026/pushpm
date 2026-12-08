import type { PostingSettingsData } from "@/services/posting-settings/load";
import { describePalette } from "./colors";

export type ImageFamily = "A" | "C";

export type ArtPersona = {
  name: string;
  description: string;
  contextSummary: string;
  userProfile: string;
  preferredTone: string;
  contentTopics: unknown;
};

export type ArtContext = { persona: ArtPersona; settings: PostingSettingsData };

export type MysticStyle = {
  model: "realism" | "super_real";
  colors?: { color: string; weight: number }[];
};

const MODEL_BY_FAMILY: Record<ImageFamily, MysticStyle["model"]> = { A: "realism", C: "super_real" };

// Both families share the company palette; only the model differs.
export function mysticStyleFor(family: ImageFamily, settings: PostingSettingsData): MysticStyle {
  const model = MODEL_BY_FAMILY[family];
  return settings.palette.length ? { model, colors: settings.palette } : { model };
}

function topicList(value: unknown) {
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === "string" && item.trim() !== "") : [];
}

function line(label: string, value: string) {
  return value.trim() ? `${label}: ${value.trim()}` : "";
}

function companySection({ persona, settings }: ArtContext) {
  const topics = topicList(persona.contentTopics).join(", ");
  const lines = [
    line("Name", persona.name),
    line("What it does", persona.description),
    line("Context", persona.contextSummary),
    line("Audience", persona.userProfile),
    line("Recurring topics", topics),
    settings.brandContext.trim(),
  ];
  return `COMPANY\n${lines.filter(Boolean).join("\n")}`;
}

function feelSection({ persona, settings }: ArtContext) {
  const tone = persona.preferredTone.trim();
  const derived = tone
    ? `Derive the mood of every image from the company description and its ${tone} tone of voice.`
    : "Derive the mood of every image from the company description.";
  return `BRAND FEEL\n${[derived, settings.imageStyle.trim()].filter(Boolean).join("\n")}`;
}

function familiesSection({ settings }: ArtContext) {
  const anchors = settings.visualAnchors.trim();
  const anchorRule = anchors
    ? `\nVISUAL ANCHOR (mandatory for family C): every image must visibly contain at least one of: ${anchors}. Name the chosen anchor explicitly in the prompt. Draw it simply and plausibly; never let a part float detached or fuse into another object.`
    : "";
  return `CHOOSE A FAMILY
- A (hero still-life): the company's own subject as one hero object on a real surface (stone, wood, metal, fabric, glass). Use it for posts about craft, materials, quality or the product itself.
- C (concept scene): one concrete scene that expresses the idea of the post, set inside or right next to the company's world. Use it for posts about strategy, change, workload, people, technology or any idea that is not a single object. Never use abstract objects as metaphors (stacked boxes, spheres, doors, stairs, empty rooms); express abstract ideas through a concrete scene.${anchorRule}`;
}

function scenesSection({ settings }: ArtContext) {
  const library = settings.sceneLibrary.trim();
  if (library) return `SCENE LIBRARY (examples to adapt, do not copy word for word)\n${library}`;
  return "SCENES\nThere is no scene library. Invent concrete scenes from the company context: real places, objects, materials and light that this company's customers would recognise.";
}

function paletteSection({ settings }: ArtContext) {
  const words = describePalette(settings.palette);
  if (!words.length) return "";
  return `PALETTE\nDominant colours, most important first: ${words.join(", ")}. Describe colours in words in the prompt, never as codes.`;
}

function avoidSection({ settings }: ArtContext) {
  const avoid = settings.imageAvoid.trim();
  return avoid ? `FORBIDDEN CONTENT (never show or imply any of these)\n${avoid}` : "";
}

const RULES = `HARD RULES
- One hero subject.
- No text, logos, brand marks, engraving or lettering anywhere in the image. Say so in the prompt.
- No hands holding objects.
- No people unless the post is about a person in the company's work; then one person seen from behind or mid-distance, no close-up face.
- Do not show or imply a specific real product, brand or claim.
- Light is hard and directional with visible shadow shapes. Include atmosphere (dust, haze) in the light.
- Compose for a mobile feed: subject centered or on a third, safe margins for square and 4:5 crops. Never a wide 16:9 composition.`;

const OUTPUT = `The prompt must be concrete: nouns, materials, light, lens, mood. 60 to 110 words, ending with "Premium editorial photography, photoreal. No text, no logos, no lettering, no hands."

OUTPUT: JSON only, no commentary:
{
  "family": "A" | "C",
  "concept": "one sentence: what the image says",
  "prompt": "the full generator prompt",
  "aspect": "1:1" | "4:5",
  "title": "5-9 word descriptive title, no emoji",
  "alt_text": "one factual sentence under 125 characters",
  "keywords": ["5 to 8 lowercase tags"],
  "risk_flags": ["any of: contains_hands, contains_face, implies_product_claim, text_risk, none"]
}`;

export function buildArtDirectorSystem(context: ArtContext): string {
  const name = context.persona.name.trim() || "this company";
  const intro = `You are the art director for ${name}. You turn a social media post into ONE image brief for a photoreal AI image generator. The image is for social media only, composed for a mobile feed. Everything company-specific comes from the sections below.`;
  return [
    intro,
    companySection(context),
    feelSection(context),
    familiesSection(context),
    scenesSection(context),
    paletteSection(context),
    avoidSection(context),
    RULES,
    OUTPUT,
  ]
    .filter(Boolean)
    .join("\n\n");
}
