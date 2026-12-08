"use client";

import { Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/Button";
import {
  MAX_SLOTS,
  platformOptions,
  type Slot,
} from "@/services/posting-settings/schemas";

const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

const controlClass =
  "h-11 min-w-0 flex-1 rounded-lg sm:flex-none border border-surface-border bg-surface px-3 text-sm text-text-primary outline-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary";

const PRESET: Slot[] = [
  { day: 2, time: "09:00", platform: "instagram" },
  { day: 2, time: "09:30", platform: "facebook" },
  { day: 5, time: "09:00", platform: "instagram" },
  { day: 5, time: "09:30", platform: "facebook" },
];

type SlotEditorProps = { slots: Slot[]; onChange: (slots: Slot[]) => void };

export function SlotEditor({ slots, onChange }: SlotEditorProps) {
  function update(index: number, patch: Partial<Slot>) {
    onChange(slots.map((slot, i) => (i === index ? { ...slot, ...patch } : slot)));
  }

  return (
    <div className="flex flex-col gap-3">
      {slots.length === 0 && (
        <p className="text-sm text-text-secondary">No slots yet. Add one or use the preset.</p>
      )}
      {slots.map((slot, index) => (
        <div key={index} className="flex flex-wrap items-center gap-2 rounded-lg border border-surface-border p-2 sm:border-0 sm:p-0">
          <select
            aria-label={`Slot ${index + 1} day`}
            value={slot.day}
            onChange={(e) => update(index, { day: Number(e.target.value) })}
            className={controlClass}
          >
            {DAYS.map((name, day) => (
              <option key={name} value={day}>
                {name}
              </option>
            ))}
          </select>
          <input
            type="time"
            aria-label={`Slot ${index + 1} time`}
            value={slot.time}
            onChange={(e) => update(index, { time: e.target.value })}
            className={controlClass}
          />
          <select
            aria-label={`Slot ${index + 1} platform`}
            value={slot.platform}
            onChange={(e) => update(index, { platform: e.target.value as Slot["platform"] })}
            className={controlClass}
          >
            {platformOptions.map((platform) => (
              <option key={platform} value={platform}>
                {platform}
              </option>
            ))}
          </select>
          <button
            type="button"
            aria-label={`Remove slot ${index + 1}`}
            onClick={() => onChange(slots.filter((_, i) => i !== index))}
            className="ml-auto inline-flex h-11 w-11 shrink-0 cursor-pointer sm:ml-0 items-center justify-center rounded-lg text-text-secondary transition-colors duration-200 hover:text-danger focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
          >
            <Trash2 className="h-4 w-4" aria-hidden />
          </button>
        </div>
      ))}
      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          variant="secondary"
          disabled={slots.length >= MAX_SLOTS}
          onClick={() => onChange([...slots, { day: 2, time: "09:00", platform: "instagram" }])}
        >
          <Plus className="h-4 w-4" aria-hidden />
          Add slot
        </Button>
        <Button type="button" variant="secondary" className="h-auto min-h-11 py-2 text-left" onClick={() => onChange(PRESET)}>
          Tuesday and Friday: Instagram 9:00, Facebook 9:30
        </Button>
      </div>
      <p className="text-xs text-text-secondary">
        {slots.length} of {MAX_SLOTS} slots used.
      </p>
    </div>
  );
}
