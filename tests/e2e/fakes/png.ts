import sharp from "sharp";
import { fingerprintImage, hammingDistance } from "@/services/duplicate-check/fingerprint";

// A 9x8 grid of grey levels blown up to a real picture. The project's difference hash reads exactly
// this grid back, so the hash of the result is predictable and tests can build images that are
// unrelated, re-encoded or "similar" on demand.
export type Grid = number[];

export function randomGrid(): Grid {
  return Array.from({ length: 72 }, () => Math.floor(Math.random() * 256));
}

export async function pngFromGrid(grid: Grid, size = 512): Promise<Buffer> {
  return sharp(Buffer.from(grid), { raw: { width: 9, height: 8, channels: 1 } })
    .resize(size, size, { kernel: "nearest" })
    .png()
    .toBuffer();
}

export async function randomPng(size = 512): Promise<Buffer> {
  return pngFromGrid(randomGrid(), size);
}

export async function distanceBetween(a: Buffer, b: Buffer) {
  return hammingDistance(await fingerprintImage(a), await fingerprintImage(b));
}

// Mutates cells until the hash distance to the base lands in [min, max] (the app calls <=10 a
// duplicate and 11..17 similar).
export async function gridAtDistance(base: Grid, min: number, max: number): Promise<{ grid: Grid; png: Buffer }> {
  const baseHash = await fingerprintImage(await pngFromGrid(base));
  for (let attempt = 0; attempt < 400; attempt++) {
    const grid = [...base];
    const flips = min + Math.floor(Math.random() * (max - min + 1));
    for (let i = 0; i < flips; i++) {
      const at = Math.floor(Math.random() * 72);
      grid[at] = (grid[at] + 90 + Math.floor(Math.random() * 80)) % 256;
    }
    const png = await pngFromGrid(grid);
    const distance = hammingDistance(baseHash, await fingerprintImage(png));
    if (distance >= min && distance <= max) return { grid, png };
  }
  throw new Error(`could not build an image ${min}..${max} bits from the base`);
}

export async function reencodeAsJpeg(png: Buffer): Promise<Buffer> {
  return sharp(png).resize(256, 256).jpeg({ quality: 55 }).toBuffer();
}

// A valid PNG padded with zero bytes after IEND: decoders ignore the tail, so size tests can hit
// an exact byte count.
export async function paddedPng(totalBytes: number): Promise<Buffer> {
  const base = await randomPng(256);
  if (base.length > totalBytes) throw new Error("base image larger than requested size");
  return Buffer.concat([base, Buffer.alloc(totalBytes - base.length)]);
}
