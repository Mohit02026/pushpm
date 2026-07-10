export type PersonaContext = {
  name: string;
  description: string;
  preferredTone: string;
  contentTopics: string[];
  keyTraits: string[];
  primaryInterests: string[];
};

type RawPersona = {
  name: string;
  description: string;
  preferredTone: string;
  contentTopics: unknown;
  keyTraits: unknown;
  primaryInterests: unknown;
};

export function toPersonaContext(persona: RawPersona): PersonaContext {
  return {
    name: persona.name,
    description: persona.description,
    preferredTone: persona.preferredTone,
    contentTopics: (persona.contentTopics as string[]) ?? [],
    keyTraits: (persona.keyTraits as string[]) ?? [],
    primaryInterests: (persona.primaryInterests as string[]) ?? [],
  };
}
