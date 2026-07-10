import { generateBlogPostMock, generateSocialPostMock, generateNewsEditionMock } from "./mock";
import type { PersonaContext } from "./types";

export { toPersonaContext } from "./types";
export type { PersonaContext };

export function generateBlogPost(persona: PersonaContext) {
  return generateBlogPostMock(persona);
}

export function generateSocialPost(persona: PersonaContext, platform: string) {
  return generateSocialPostMock(persona, platform);
}

export function generateNewsEdition(persona: PersonaContext) {
  return generateNewsEditionMock(persona);
}
