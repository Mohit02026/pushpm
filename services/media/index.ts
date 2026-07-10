import { randomUUID } from "crypto";
import { mkdir, writeFile } from "fs/promises";
import path from "path";
import { prisma } from "@/lib/prisma";
import { getPersona } from "@/services/persona";
import { generateImage, dimensionsFor, type GenerateImageInput } from "@/services/image-generation";
import { logGenerationJob } from "@/services/analytics/logJob";
import { deductCredits } from "@/services/billing";

const ALLOWED_MIME_TYPES = new Set(["image/png", "image/jpeg", "image/webp", "image/gif"]);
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
  if (file.size > MAX_UPLOAD_BYTES) {
    throw new InvalidUploadError("File exceeds 10MB limit");
  }

  const dir = path.join(process.cwd(), "public", "uploads", personaId);
  await mkdir(dir, { recursive: true });

  const extension = file.type.split("/")[1];
  const filename = `${randomUUID()}.${extension}`;
  const buffer = Buffer.from(await file.arrayBuffer());
  await writeFile(path.join(dir, filename), buffer);

  return prisma.mediaAsset.create({
    data: {
      personaId,
      url: `/uploads/${personaId}/${filename}`,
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
  const { url } = await generateImage(personaId, input.prompt, width, height);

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
