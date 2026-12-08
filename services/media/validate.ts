import sharp from "sharp";

export class UndecodableImageError extends Error {}

export const MAX_INPUT_PIXELS = 40_000_000;
const ALLOWED_FORMATS = new Set(["png", "jpeg", "webp"]);

// The declared MIME type is client-controlled, so the bytes are decoded and the decoded format decides.
export async function decodeImage(data: Buffer) {
  try {
    const options = { limitInputPixels: MAX_INPUT_PIXELS };
    const { format } = await sharp(data, options).metadata();
    if (!format || !ALLOWED_FORMATS.has(format)) throw new UndecodableImageError("format");
    if (format === "webp") {
      // None of the publishing targets accept WebP, so it is converted to PNG on the way in.
      return { data: await sharp(data, options).png().toBuffer(), extension: "png" };
    }
    await sharp(data, options).resize(8, 8, { fit: "fill" }).raw().toBuffer();
    return { data, extension: format === "jpeg" ? "jpg" : "png" };
  } catch {
    throw new UndecodableImageError("File must be a valid PNG, JPEG or WebP image");
  }
}
