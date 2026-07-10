import { randomUUID } from "crypto";
import { mkdir, writeFile } from "fs/promises";
import path from "path";

const GRADIENTS = [
  ["#6366F1", "#8B5CF6"],
  ["#8B5CF6", "#F43F5E"],
  ["#10B981", "#6366F1"],
];

function wrapText(text: string, maxCharsPerLine: number): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let current = "";

  for (const word of words) {
    if ((current + " " + word).trim().length > maxCharsPerLine) {
      if (current) lines.push(current.trim());
      current = word;
    } else {
      current = `${current} ${word}`.trim();
    }
  }
  if (current) lines.push(current.trim());
  return lines.slice(0, 6);
}

function buildSvg(prompt: string, width: number, height: number) {
  const [from, to] = GRADIENTS[Math.floor(Math.random() * GRADIENTS.length)];
  const lines = wrapText(prompt, 42);
  const lineHeight = Math.round(height * 0.045);
  const startY = height / 2 - (lines.length * lineHeight) / 2;

  const textElements = lines
    .map(
      (line, i) =>
        `<text x="50%" y="${startY + i * lineHeight}" text-anchor="middle" fill="white" fill-opacity="0.9" font-family="sans-serif" font-size="${lineHeight * 0.6}">${escapeXml(line)}</text>`
    )
    .join("");

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
  <defs>
    <linearGradient id="g" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="${from}" />
      <stop offset="100%" stop-color="${to}" />
    </linearGradient>
  </defs>
  <rect width="100%" height="100%" fill="url(#g)" />
  <text x="24" y="${height - 24}" fill="white" fill-opacity="0.6" font-family="monospace" font-size="16">AI GENERATED</text>
  ${textElements}
</svg>`;
}

function escapeXml(text: string) {
  return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

export async function generateImageMock(
  personaId: string,
  prompt: string,
  width: number,
  height: number
) {
  const svg = buildSvg(prompt, width, height);
  const dir = path.join(process.cwd(), "public", "generated", personaId);
  await mkdir(dir, { recursive: true });

  const filename = `${randomUUID()}.svg`;
  await writeFile(path.join(dir, filename), svg, "utf-8");

  return { url: `/generated/${personaId}/${filename}` };
}
