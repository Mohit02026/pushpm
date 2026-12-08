import sharp from "sharp";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getPersona } from "@/services/persona";
import { CONNECTION_PLATFORMS } from "@/services/social-connections/schemas";
import { checkImage, DuplicateContentError, type Check } from "./index";
import { makeThumb } from "./thumb";

const ALLOWED_FORMATS = new Set(["png", "jpeg", "webp"]);
const MAX_INPUT_PIXELS = 40_000_000;
const MAX_BYTES = 15 * 1024 * 1024;
const PREVIEW_CHARS = 160;

export class InvalidRegistryInputError extends Error {}
export class RegistryEntryNotFoundError extends Error {}

export const manualEntrySchema = z
  .object({
    caption: z.string().trim().max(5000),
    platform: z.enum(CONNECTION_PLATFORMS),
    usedAt: z.string().trim().min(1, "Date is required").pipe(z.coerce.date()),
    label: z.string().trim().max(120).optional(),
  })
  .strict();

export const checkSchema = z.object({ platform: z.enum(CONNECTION_PLATFORMS).optional() }).strict();

// Decoding (not just reading the header) catches truncated or disguised files.
async function readImage(file: File) {
  if (file.size === 0) throw new InvalidRegistryInputError("Image is empty");
  if (file.size > MAX_BYTES) throw new InvalidRegistryInputError("Image exceeds the 15MB limit");
  const data = Buffer.from(await file.arrayBuffer());
  try {
    const options = { limitInputPixels: MAX_INPUT_PIXELS };
    const { format } = await sharp(data, options).metadata();
    if (!format || !ALLOWED_FORMATS.has(format)) throw new Error("format");
    await sharp(data, options).resize(8, 8, { fit: "fill" }).raw().toBuffer();
  } catch {
    throw new InvalidRegistryInputError("File must be a valid PNG, JPEG or WebP image");
  }
  return data;
}

export async function listRegistry(userId: string, personaId: string) {
  await getPersona(userId, personaId);
  const rows = await prisma.imageFingerprint.findMany({
    where: { personaId },
    orderBy: { usedAt: "desc" },
  });
  return rows.map((row) => ({
    id: row.id,
    source: row.source,
    platform: row.platform,
    label: row.label,
    usedAt: row.usedAt,
    captionPreview: row.caption ? row.caption.slice(0, PREVIEW_CHARS) : null,
    family: row.family,
    concept: row.concept,
    thumb: row.thumb,
  }));
}

export type ManualEntryInput = {
  file: File;
  caption: string;
  platform: string;
  usedAt: Date;
  label?: string;
};

function duplicateMessage(check: Check) {
  const top = check.matches[0];
  const when = top.usedAt.toISOString().slice(0, 10);
  return `This image is already in the registry: ${top.label ?? top.source} (${top.platform ?? "any platform"}, ${when})`;
}

export async function addManualEntry(userId: string, personaId: string, input: ManualEntryInput) {
  await getPersona(userId, personaId);
  const data = await readImage(input.file);
  const check = await checkImage(personaId, data, { platform: input.platform, at: input.usedAt });
  if (check.verdict === "duplicate") throw new DuplicateContentError(duplicateMessage(check));

  const row = await prisma.imageFingerprint.create({
    data: {
      personaId,
      source: input.usedAt.getTime() < Date.now() ? "posted" : "scheduled",
      hash: check.hash,
      caption: input.caption || null,
      platform: input.platform,
      label: input.label || null,
      thumb: await makeThumb(data),
      usedAt: input.usedAt,
    },
  });
  return { id: row.id, source: row.source, hash: row.hash, similar: check.verdict === "similar" ? check.matches : [] };
}

export async function checkUpload(userId: string, personaId: string, file: File, platform?: string): Promise<Check> {
  await getPersona(userId, personaId);
  const data = await readImage(file);
  const { verdict, matches } = await checkImage(personaId, data, platform ? { platform, at: new Date() } : {});
  return { verdict, matches };
}

export async function deleteEntry(userId: string, personaId: string, entryId: string) {
  await getPersona(userId, personaId);
  const { count } = await prisma.imageFingerprint.deleteMany({ where: { id: entryId, personaId } });
  if (count === 0) throw new RegistryEntryNotFoundError("Entry not found");
}
