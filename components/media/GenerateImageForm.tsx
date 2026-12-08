"use client";

import { FormEvent, useState } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { Sparkles, ImageIcon } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Textarea } from "@/components/ui/Textarea";
import { Select } from "@/components/ui/Select";
import { aspectRatioOptions, resolutionOptions } from "@/services/image-generation/schemas";

export function GenerateImageForm({ personaId }: { personaId: string }) {
  const router = useRouter();
  const [prompt, setPrompt] = useState("");
  const [aspectRatio, setAspectRatio] = useState<string>(aspectRatioOptions[1]);
  const [resolution, setResolution] = useState<string>(resolutionOptions[1]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<string | null>(null);

  const remaining = 10 - prompt.trim().length;

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setLoading(true);

    const res = await fetch(`/api/personas/${personaId}/media/generate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ prompt, aspectRatio, resolution }),
    });

    setLoading(false);

    if (!res.ok) {
      const body = await res.json().catch(() => ({ error: "Something went wrong" }));
      setError(body.error);
      return;
    }

    const asset = await res.json();
    setResult(asset.url);
    router.refresh();
  }

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-2 [&>*]:min-w-0">
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <Textarea
          label="Prompt"
          name="prompt"
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          placeholder="A serene mountain landscape at sunset with golden light streaming through clouds..."
          rows={5}
        />
        {remaining > 0 && (
          <p className="text-sm text-warning">{remaining} more characters needed</p>
        )}
        <div className="grid grid-cols-2 gap-4">
          <Select
            label="Aspect Ratio"
            name="aspectRatio"
            options={aspectRatioOptions}
            value={aspectRatio}
            onChange={(e) => setAspectRatio(e.target.value)}
          />
          <Select
            label="Resolution"
            name="resolution"
            options={resolutionOptions}
            value={resolution}
            onChange={(e) => setResolution(e.target.value)}
          />
        </div>
        {error && (
          <p role="alert" className="text-sm text-danger">
            {error}
          </p>
        )}
        <Button type="submit" loading={loading} disabled={remaining > 0}>
          <Sparkles className="h-4 w-4" aria-hidden />
          Generate Image
        </Button>
      </form>

      <div className="flex min-h-64 flex-col items-center justify-center gap-2 rounded-lg border border-surface-border bg-surface p-6 text-center">
        {result ? (
          <div className="relative aspect-video w-full max-w-full">
            <Image src={result} alt={prompt} fill unoptimized className="rounded-lg object-cover" />
          </div>
        ) : (
          <>
            <ImageIcon className="h-8 w-8 text-text-secondary" aria-hidden />
            <p className="font-medium text-text-primary">No image generated yet</p>
            <p className="text-sm text-text-secondary">
              Fill in the form and click generate to create an AI-generated image. Your result
              will appear here.
            </p>
          </>
        )}
      </div>
    </div>
  );
}
