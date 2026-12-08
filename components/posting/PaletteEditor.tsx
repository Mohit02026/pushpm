"use client";

import { Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { MAX_PALETTE, type PaletteEntry } from "@/services/posting-settings/schemas";

type PaletteEditorProps = { palette: PaletteEntry[]; onChange: (palette: PaletteEntry[]) => void };

const CANDIDATES = ["#1E3A8A", "#0EA5E9", "#F59E0B", "#10B981", "#6B7280", "#EF4444"];

function nextColor(palette: PaletteEntry[]): string {
  const used = new Set(palette.map((p) => p.color.toUpperCase()));
  return CANDIDATES.find((c) => !used.has(c)) ?? "#000000";
}

export function PaletteEditor({ palette, onChange }: PaletteEditorProps) {
  function update(index: number, patch: Partial<PaletteEntry>) {
    onChange(palette.map((entry, i) => (i === index ? { ...entry, ...patch } : entry)));
  }

  return (
    <div className="flex flex-col gap-3">
      <span className="text-sm font-medium text-text-primary">Palette</span>
      <p className="text-sm text-text-secondary">
        Up to {MAX_PALETTE} colors. Weight is how much of the image each color should take.
      </p>
      {palette.map((entry, index) => (
        <div key={index} className="flex flex-wrap items-center gap-3 sm:flex-nowrap">
          <input
            type="color"
            aria-label={`Color ${index + 1}`}
            value={entry.color}
            onChange={(e) => update(index, { color: e.target.value.toUpperCase() })}
            className="h-11 w-14 shrink-0 cursor-pointer rounded-lg border border-surface-border bg-surface p-1"
          />
          <span className="w-20 shrink-0 font-mono text-sm text-text-secondary">{entry.color}</span>
          <input
            type="range"
            aria-label={`Color ${index + 1} weight`}
            min={0.05}
            max={1}
            step={0.05}
            value={entry.weight}
            onChange={(e) => update(index, { weight: Number(e.target.value) })}
            className="h-11 min-w-0 flex-1 cursor-pointer accent-primary"
          />
          <span className="w-10 shrink-0 text-sm tabular-nums text-text-secondary">{entry.weight.toFixed(2)}</span>
          <button
            type="button"
            aria-label={`Remove color ${index + 1}`}
            onClick={() => onChange(palette.filter((_, i) => i !== index))}
            className="inline-flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-lg text-text-secondary transition-colors duration-200 hover:text-danger focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
          >
            <Trash2 className="h-4 w-4" aria-hidden />
          </button>
        </div>
      ))}
      <div>
        <Button
          type="button"
          variant="secondary"
          disabled={palette.length >= MAX_PALETTE}
          onClick={() => onChange([...palette, { color: nextColor(palette), weight: 0.5 }])}
        >
          <Plus className="h-4 w-4" aria-hidden />
          Add color
        </Button>
      </div>
    </div>
  );
}
