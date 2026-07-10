import { generateImageMock } from "./mock";

export function generateImage(personaId: string, prompt: string, width: number, height: number) {
  return generateImageMock(personaId, prompt, width, height);
}

export { dimensionsFor, generateImageSchema, aspectRatioOptions, resolutionOptions } from "./schemas";
export type { GenerateImageInput } from "./schemas";
