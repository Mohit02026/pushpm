import sharp from "sharp";

// A small inline preview so the registry can show what each entry looks like. About 10 KB each.
export async function makeThumb(data: Buffer): Promise<string | null> {
  try {
    const jpeg = await sharp(data, { limitInputPixels: 40_000_000 })
      .resize({ width: 320, height: 320, fit: "inside", withoutEnlargement: true })
      .jpeg({ quality: 72 })
      .toBuffer();
    return `data:image/jpeg;base64,${jpeg.toString("base64")}`;
  } catch {
    return null;
  }
}
