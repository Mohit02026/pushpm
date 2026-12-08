import sharp from "sharp";

const POPCOUNT = [0, 1, 1, 2, 1, 2, 2, 3, 1, 2, 2, 3, 2, 3, 3, 4];

// Difference hash: survives resizing, re-encoding and metadata changes, so a re-export of the
// same picture still matches. It cannot see "same idea, redrawn"; the concept check covers that.
export async function fingerprintImage(data: Buffer) {
  const pixels = await sharp(data).rotate().resize(9, 8, { fit: "fill" }).greyscale().raw().toBuffer();
  let bits = "";
  for (let y = 0; y < 8; y++) {
    for (let x = 0; x < 8; x++) bits += pixels[y * 9 + x] > pixels[y * 9 + x + 1] ? "1" : "0";
  }
  let hex = "";
  for (let i = 0; i < 64; i += 4) hex += parseInt(bits.slice(i, i + 4), 2).toString(16);
  return hex;
}

export function hammingDistance(a: string, b: string) {
  if (!a || a.length !== b.length) return 64;
  let distance = 0;
  for (let i = 0; i < Math.min(a.length, b.length); i++) {
    distance += POPCOUNT[parseInt(a[i], 16) ^ parseInt(b[i], 16)];
  }
  return distance;
}
