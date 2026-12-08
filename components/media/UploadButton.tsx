"use client";

import { ChangeEvent, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Upload } from "lucide-react";
import { Button } from "@/components/ui/Button";

export function UploadButton({ personaId }: { personaId: string }) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;

    setError(null);
    setLoading(true);

    const formData = new FormData();
    formData.append("file", file);

    const res = await fetch(`/api/personas/${personaId}/media/upload`, {
      method: "POST",
      body: formData,
    });

    setLoading(false);
    event.target.value = "";

    if (!res.ok) {
      const body = await res.json().catch(() => ({ error: "Upload failed" }));
      setError(body.error);
      return;
    }

    router.refresh();
  }

  return (
    <div className="flex flex-col items-start gap-1 sm:items-end">
      <Button loading={loading} onClick={() => inputRef.current?.click()}>
        <Upload className="h-4 w-4" aria-hidden />
        Upload Media
      </Button>
      <input
        ref={inputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp,image/gif"
        onChange={handleChange}
        className="hidden"
        aria-label="Upload media file"
      />
      {error && (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      )}
    </div>
  );
}
