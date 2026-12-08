"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { Sparkles } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Textarea } from "@/components/ui/Textarea";
import { Select } from "@/components/ui/Select";
import { SocialImageResult, type SocialImageResponse } from "./SocialImageResult";

const PLATFORMS = ["instagram", "facebook", "linkedin"] as const;
const MIN_TOPIC = 10;

export function SocialImageForm({ personaId }: { personaId: string }) {
  const router = useRouter();
  const [platform, setPlatform] = useState<string>(PLATFORMS[0]);
  const [topic, setTopic] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<SocialImageResponse | null>(null);

  const remaining = MIN_TOPIC - topic.trim().length;

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setResult(null);
    setLoading(true);
    try {
      const res = await fetch(`/api/personas/${personaId}/media/social-image`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ platform, topic }),
      });
      const body = await res.json().catch(() => ({ error: "Something went wrong" }));
      if (!res.ok) {
        setError(body.error ?? "Something went wrong");
        return;
      }
      setResult(body as SocialImageResponse);
      router.refresh();
    } catch {
      setError("Could not reach the server. Check your connection and try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-2 [&>*]:min-w-0">
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <Select
          label="Platform"
          name="platform"
          options={PLATFORMS}
          value={platform}
          onChange={(e) => setPlatform(e.target.value)}
        />
        <Textarea
          label="Topic or post text"
          name="topic"
          value={topic}
          onChange={(e) => setTopic(e.target.value)}
          placeholder="Paste the post text or describe what the image is for..."
          rows={6}
          maxLength={1500}
        />
        {remaining > 0 && <p className="text-sm text-warning">{remaining} more characters needed</p>}
        {error && (
          <p role="alert" className="text-sm text-danger">
            {error}
          </p>
        )}
        {loading && (
          <p role="status" className="text-sm text-text-secondary">
            Writing the brief and rendering the image. This can take up to about 2 minutes. Keep this page open.
          </p>
        )}
        <Button type="submit" loading={loading} disabled={remaining > 0}>
          <Sparkles className="h-4 w-4" aria-hidden />
          Create social image
        </Button>
      </form>

      <div>
        {result ? (
          <SocialImageResult result={result} />
        ) : (
          <div className="flex min-h-64 flex-col items-center justify-center gap-2 rounded-lg border border-surface-border bg-surface p-6 text-center">
            <p className="font-medium text-text-primary">No image yet</p>
            <p className="text-sm text-text-secondary">The brief, image and duplicate check will appear here.</p>
          </div>
        )}
      </div>
    </div>
  );
}
