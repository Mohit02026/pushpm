import type { PaletteColor } from "@/services/posting-settings/load";

const HEX = /^#?([0-9a-f]{6})$/i;

function toHsl(hex: string): { h: number; s: number; l: number } | null {
  const match = HEX.exec(hex.trim());
  if (!match) return null;
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(match[1].slice(i, i + 2), 16) / 255);
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  const d = max - min;
  if (d === 0) return { h: 0, s: 0, l };
  const s = d / (1 - Math.abs(2 * l - 1));
  const raw = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return { h: (raw * 60 + 360) % 360, s, l };
}

function lightnessWord(l: number) {
  if (l < 0.2) return "very dark";
  if (l < 0.38) return "deep";
  if (l < 0.62) return "mid-tone";
  if (l < 0.82) return "soft light";
  return "pale";
}

const HUES: [number, string][] = [
  [15, "red"], [40, "orange"], [52, "golden yellow"], [70, "yellow-green"], [150, "green"],
  [190, "teal"], [250, "blue"], [290, "violet"], [335, "magenta"], [361, "red"],
];

function hueWord(h: number, l: number) {
  const name = HUES.find(([limit]) => h < limit)?.[1] ?? "red";
  if (name === "orange" && l < 0.45) return "brown";
  if (name === "golden yellow" && l < 0.45) return "olive-brown";
  return name;
}

export function describeColor(hex: string): string | null {
  const hsl = toHsl(hex);
  if (!hsl) return null;
  if (hsl.s < 0.08) return hsl.l < 0.25 ? "near black" : hsl.l > 0.85 ? "off white" : `${lightnessWord(hsl.l)} grey`;
  const muted = hsl.s < 0.3 ? "muted " : "";
  return `${muted}${lightnessWord(hsl.l)} ${hueWord(hsl.h, hsl.l)}`;
}

// Hex codes are for the generator's styling parameter only; the art director works in words.
export function describePalette(palette: PaletteColor[]): string[] {
  const sorted = [...palette].sort((a, b) => b.weight - a.weight);
  return sorted.flatMap((entry) => describeColor(entry.color) ?? []);
}
