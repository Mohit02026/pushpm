import { randomUUID } from "crypto";
import { prisma } from "@/lib/prisma";
import { getPersona } from "@/services/persona";
import { generateImage, dimensionsFor, type GenerateImageInput } from "@/services/image-generation";
import { logGenerationJob } from "@/services/analytics/logJob";
import { addCredits, deductCredits } from "@/services/billing";
import { CREDIT_COSTS } from "@/services/billing/plans";
import { saveFile } from "@/services/storage";
import { decodeImage } from "./validate";

const ALLOWED_MIME_TYPES = new Set(["image/png", "image/jpeg", "image/webp"]);
const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;

export class InvalidUploadError extends Error {}

export async function listMedia(userId: string, personaId: string) {
  await getPersona(userId, personaId);
  return prisma.mediaAsset.findMany({
    where: { personaId },
    orderBy: { createdAt: "desc" },
  });
}

export async function uploadMedia(userId: string, personaId: string, file: File) {
  await getPersona(userId, personaId);

  if (!ALLOWED_MIME_TYPES.has(file.type)) {
    throw new InvalidUploadError("Unsupported file type");
  }
  if (file.size === 0) {
    throw new InvalidUploadError("File is empty");
  }
  if (file.size > MAX_UPLOAD_BYTES) {
    throw new InvalidUploadError("File exceeds 10MB limit");
  }

  const image = await decodeImage(Buffer.from(await file.arrayBuffer())).catch(() => {
    throw new InvalidUploadError("File must be a valid PNG, JPEG or WebP image");
  });
  const url = await saveFile(`uploads/${personaId}`, `${randomUUID()}.${image.extension}`, image.data);

  return prisma.mediaAsset.create({
    data: {
      personaId,
      url,
      source: "upload",
      width: 0,
      height: 0,
    },
  });
}

export async function generateMediaAsset(
  userId: string,
  personaId: string,
  input: GenerateImageInput
) {
  await getPersona(userId, personaId);
  await deductCredits(userId, "media");

  const { width, height } = dimensionsFor(input.aspectRatio, input.resolution);
  const { url } = await generateImage(personaId, input).catch(async (err) => {
    await addCredits(userId, CREDIT_COSTS.media);
    throw err;
  });

  const asset = await prisma.mediaAsset.create({
    data: {
      personaId,
      url,
      prompt: input.prompt,
      source: "ai",
      width,
      height,
    },
  });
  await logGenerationJob(personaId, "media");
  return asset;
}

export { generateSocialImageAsset } from "./socialImage";
export type { SocialImageInput, SerializableDuplicate } from "./socialImage";
