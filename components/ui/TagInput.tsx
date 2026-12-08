"use client";

import { KeyboardEvent, useState } from "react";
import { X } from "lucide-react";

type TagInputProps = {
  label: string;
  name: string;
  value: string[];
  onChange: (tags: string[]) => void;
  helperText?: string;
};

export function TagInput({ label, name, value, onChange, helperText }: TagInputProps) {
  const [draft, setDraft] = useState("");
  const inputId = `${name}-input`;

  function addTag() {
    const tag = draft.trim();
    if (tag && !value.includes(tag)) {
      onChange([...value, tag]);
    }
    setDraft("");
  }

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Enter" || event.key === ",") {
      event.preventDefault();
      addTag();
    } else if (event.key === "Backspace" && draft === "" && value.length > 0) {
      onChange(value.slice(0, -1));
    }
  }

  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={inputId} className="text-sm font-medium text-text-primary">
        {label}
      </label>
      <div className="flex min-h-11 flex-wrap items-center gap-2 rounded-lg border border-surface-border bg-surface p-2">
        {value.map((tag) => (
          <span
            key={tag}
            className="flex items-center gap-1 rounded-md bg-primary/15 px-2 py-1 text-sm text-text-primary"
          >
            {tag}
            <button
              type="button"
              onClick={() => onChange(value.filter((t) => t !== tag))}
              aria-label={`Remove ${tag}`}
              className="-my-1.5 -mr-1.5 flex h-9 w-9 cursor-pointer items-center justify-center rounded text-text-secondary hover:text-danger"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </span>
        ))}
        <input
          id={inputId}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={handleKeyDown}
          onBlur={addTag}
          placeholder="Type and press Enter"
          className="h-8 min-w-[120px] flex-1 bg-transparent text-sm text-text-primary outline-none placeholder:text-text-secondary"
        />
      </div>
      {helperText && <p className="text-sm text-text-secondary">{helperText}</p>}
    </div>
  );
}
