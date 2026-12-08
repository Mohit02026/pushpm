"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

type MediaOption = { id: string; url: string; label: string };

export function AttachMedia({
  personaId,
  postId,
  currentUrl,
  options,
  required,
}: {
  personaId: string;
  postId: string;
  currentUrl: string | null;
  options: MediaOption[];
  required: boolean;
}) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const selectedId = options.find((option) => option.url === currentUrl)?.id ?? "";

  async function handleChange(mediaAssetId: string) {
    setError(null);
    const res = await fetch(`/api/personas/${personaId}/social-posts/${postId}/media`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ mediaAssetId: mediaAssetId || null }),
    });
    if (!res.ok) {
      const body = await res.json().catch(() => ({ error: "Something went wrong" }));
      setError(body.error);
      return;
    }
    router.refresh();
  }

  return (
    <div className="flex flex-col gap-1.5">
      {currentUrl && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={currentUrl} alt="" className="h-32 w-full rounded-lg object-cover" />
      )}
      <label className="text-xs font-medium text-text-secondary" htmlFor={`media-${postId}`}>
        Image{required ? " (required for Instagram)" : " (optional)"}
      </label>
      <select
        id={`media-${postId}`}
        value={selectedId}
        onChange={(event) => handleChange(event.target.value)}
        className="h-10 w-full min-w-0 rounded-lg border border-surface-border bg-surface px-2 text-sm text-text-primary"
      >
        <option value="">No image</option>
        {options.map((option) => (
          <option key={option.id} value={option.id}>
            {option.label}
          </option>
        ))}
      </select>
      {error && (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      )}
    </div>
  );
}
