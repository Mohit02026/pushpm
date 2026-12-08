"use client";

import { useState } from "react";
import { GenerateButton } from "./GenerateButton";

type MediaOption = { id: string; label: string };

const PLATFORMS = ["instagram", "facebook", "twitter", "linkedin"] as const;

export function GeneratePanel({ personaId, media }: { personaId: string; media: MediaOption[] }) {
  const [theme, setTheme] = useState("");
  const [mediaAssetId, setMediaAssetId] = useState("");
  const endpoint = `/api/personas/${personaId}/social-posts`;
  const trimmed = theme.trim();
  const options = {
    ...(trimmed.length >= 5 ? { theme: trimmed } : {}),
    ...(mediaAssetId ? { mediaAssetId } : {}),
  };

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-end">
        <div className="flex w-full min-w-0 flex-col gap-1.5 sm:min-w-[220px] sm:flex-1">
          <label htmlFor="generate-theme" className="text-xs font-medium text-text-secondary">
            Theme (optional, otherwise your content topics rotate)
          </label>
          <input
            id="generate-theme"
            value={theme}
            maxLength={300}
            onChange={(event) => setTheme(event.target.value)}
            className="h-10 w-full rounded-lg border border-surface-border bg-surface px-3 text-sm text-text-primary"
          />
        </div>
        <div className="flex w-full min-w-0 flex-col gap-1.5 sm:w-auto sm:max-w-xs">
          <label htmlFor="generate-image" className="text-xs font-medium text-text-secondary">
            Image (optional)
          </label>
          <select
            id="generate-image"
            value={mediaAssetId}
            onChange={(event) => setMediaAssetId(event.target.value)}
            className="h-10 w-full min-w-0 rounded-lg border border-surface-border bg-surface px-2 text-sm text-text-primary"
          >
            <option value="">No image</option>
            {media.map((option) => (
              <option key={option.id} value={option.id}>
                {option.label}
              </option>
            ))}
          </select>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
        <GenerateButton endpoint={endpoint} body={options} label="Generate All Posts" className="col-span-2 sm:col-auto" />
        {PLATFORMS.map((platform) => (
          <GenerateButton
            key={platform}
            endpoint={endpoint}
            body={{ platform, ...options }}
            label={platform[0].toUpperCase() + platform.slice(1)}
          />
        ))}
      </div>
    </div>
  );
}
