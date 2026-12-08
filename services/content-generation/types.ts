export type PersonaContext = {
  name: string;
  description: string;
  contextSummary?: string;
  userProfile?: string;
  preferredTone: string;
  formalityLevel?: string;
  contentTopics: string[];
  generationGuidelines?: string[];
  keyTraits: string[];
  primaryInterests: string[];
};

type RawPersona = {
  name: string;
  description: string;
  contextSummary: string;
  userProfile: string;
  preferredTone: string;
  formalityLevel: string;
  generationGuidelines: unknown;
  contentTopics: unknown;
  keyTraits: unknown;
  primaryInterests: unknown;
};

function asStrings(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === "string") : [];
}

export function toPersonaContext(persona: RawPersona): PersonaContext {
  return {
    name: persona.name,
    description: persona.description,
    contextSummary: persona.contextSummary,
    userProfile: persona.userProfile,
    preferredTone: persona.preferredTone,
    formalityLevel: persona.formalityLevel,
    generationGuidelines: asStrings(persona.generationGuidelines),
    contentTopics: (persona.contentTopics as string[]) ?? [],
    keyTraits: (persona.keyTraits as string[]) ?? [],
    primaryInterests: (persona.primaryInterests as string[]) ?? [],
  };
}
