import { generateImageMock } from "./mock";
import { generateImageFreepik, type MysticStyle } from "./real";
import { dimensionsFor, type GenerateImageInput } from "./schemas";

export function generateImage(personaId: string, input: GenerateImageInput, style?: MysticStyle) {
  if (process.env.IMAGE_PROVIDER === "freepik") {
    return generateImageFreepik(personaId, input, style);
  }
  const { width, height } = dimensionsFor(input.aspectRatio, input.resolution);
  return generateImageMock(personaId, input.prompt, width, height);
}

export { ImageGenerationError } from "./real";
export type { MysticStyle } from "./real";
export { dimensionsFor, generateImageSchema, aspectRatioOptions, resolutionOptions } from "./schemas";
export type { GenerateImageInput } from "./schemas";
