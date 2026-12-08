// Two unrelated companies. Their markers must never appear in each other's prompts.
export type CompanyKind = "optometry" | "bakery";

export const COMPANY_MARKERS: Record<CompanyKind, { own: RegExp; foreign: RegExp }> = {
  optometry: { own: /optometr|OptiOpto/i, foreign: /bakery|sourdough|Maple Street|croissant/i },
  bakery: { own: /sourdough|Maple Street/i, foreign: /optometr|OptiOpto|phoropter|frame vendors/i },
};

export function personaPayload(kind: CompanyKind, suffix: string) {
  if (kind === "optometry") {
    return {
      name: `OptiOpto E2E ${suffix}`,
      description: "Operations partner for independent optometry practices.",
      contextSummary:
        "OptiOpto takes administrative work off independent optometry practices so owners can stay in the exam room.",
      userProfile: "Practice owners, optometrists and opticians running independent practices.",
      keyTraits: ["practical", "independent", "direct"],
      primaryInterests: ["optometry"],
      professionalSkills: [],
      personalInterests: [],
      learningAreas: [],
      contentTopics: ["independence versus consolidation", "the hidden cost of admin work", "frame vendor margins"],
      contentFormats: ["short posts"],
      generationGuidelines: ["Speak practitioner to practitioner"],
      preferredTone: "professional",
      detailLevel: "balanced",
      formalityLevel: "semi-formal",
      contentComplexity: "intermediate",
    };
  }
  return {
    name: `Maple Street Bakery E2E ${suffix}`,
    description: "A neighbourhood bakery known for slow sourdough and seasonal pies.",
    contextSummary: "Maple Street Bakery bakes sourdough, croissants and seasonal fruit pies in small batches every morning.",
    userProfile: "Neighbours, commuters and families who buy bread most days of the week.",
    keyTraits: ["warm", "patient", "local"],
    primaryInterests: ["baking"],
    professionalSkills: [],
    personalInterests: [],
    learningAreas: [],
    contentTopics: ["sourdough starters", "seasonal pies", "early mornings in the bakery"],
    contentFormats: ["short posts"],
    generationGuidelines: ["Keep it warm and neighbourly"],
    preferredTone: "friendly",
    detailLevel: "balanced",
    formalityLevel: "casual",
    contentComplexity: "beginner",
  };
}

export const BAKERY_SETTINGS = {
  timezone: "America/Chicago",
  slots: [
    { day: 1, time: "08:00", platform: "instagram" },
    { day: 4, time: "08:30", platform: "facebook" },
  ],
  spelling: "en-US",
  allowServiceMentions: true,
  allowCallToAction: true,
  alwaysHashtags: ["freshbaked", "maplestreet"],
  bannedWords: "cheap, discount, artisanal",
  brandContext:
    "Maple Street Bakery sells sourdough loaves, croissants and seasonal pies. Open from 6am. Everything is baked on site.",
  voiceExamples: "The starter doesn't care that it is Monday. It wants feeding at six, and so do we.",
  brandRules: "Warm, neighbourly, first person plural. One question at the end.",
  visualAnchors: "a sourdough loaf, a croissant, or a fruit pie",
  imageAvoid: "text, logos, hands, faces",
  palette: [
    { color: "#F2D4A0", weight: 0.7 },
    { color: "#8B5A2B", weight: 0.4 },
  ],
  imageStyle: "Warm morning light, flour dust, wooden surfaces, shallow depth of field.",
  sceneLibrary: "A cooling rack of loaves by a bakery window at dawn.",
};

// Every field the posting settings form can save, with values that exercise normalisation.
export function fullSettingsBody() {
  return {
    timezone: "Europe/Berlin",
    slots: [
      { day: 0, time: "07:15", platform: "instagram" },
      { day: 6, time: "23:59", platform: "linkedin" },
      { day: 3, time: "00:00", platform: "facebook" },
    ],
    brandContext: "Context line one.\nContext line two.",
    voiceExamples: "Example one.\n\nExample two.",
    brandRules: "Rule one. Rule two.",
    bannedWords: "alpha, beta\ngamma",
    alwaysHashtags: ["Alpha", "alpha", "Beta_2", "GAMMA"],
    spelling: "en-GB",
    allowServiceMentions: true,
    allowCallToAction: true,
    imageStyle: "Style notes.",
    visualAnchors: "a kettle, a cup",
    imageAvoid: "faces, text",
    palette: [
      { color: "#aabbcc", weight: 0.9 },
      { color: "#112233", weight: 0.05 },
    ],
    sceneLibrary: "Scene one.\nScene two.",
  };
}
