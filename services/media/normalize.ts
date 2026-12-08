import sharp from "sharp";

// None of the publishing targets accept WebP, so it is converted to PNG on the way in.
export async function toPublishableImage(data: Buffer, mimeType: string) {
  if (mimeType === "image/webp") {
    return { data: await sharp(data).png().toBuffer(), extension: "png" };
  }
  return { data, extension: mimeType.split("/")[1] === "jpeg" ? "jpg" : mimeType.split("/")[1] };
}

