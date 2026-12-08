"use client";

import { FormEvent, useState } from "react";
import { Button } from "@/components/ui/Button";
import { Field } from "@/components/ui/Field";
import { PLATFORMS } from "./platforms";

type Match = { label: string | null; source: string; platform: string | null; usedAt: string; score: number };
type Result = { verdict: "ok" | "similar" | "duplicate"; matches: Match[] };

const VERDICTS = {
  ok: { text: "No match found. Safe to use.", style: "bg-success/15 text-success" },
  similar: { text: "Similar to something already used.", style: "bg-warning/15 text-warning" },
  duplicate: { text: "Duplicate of something already used.", style: "bg-danger/15 text-danger" },
};

export function CheckImageTool({ personaId }: { personaId: string }) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<Result | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setResult(null);
    setLoading(true);
    const res = await fetch(`/api/personas/${personaId}/used-media/check`, {
      method: "POST",
      body: new FormData(event.currentTarget),
    });
    setLoading(false);
    const body = await res.json().catch(() => ({ error: "Check failed" }));
    if (!res.ok) {
      setError(body.error);
      return;
    }
    setResult(body);
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4 rounded-lg border border-surface-border bg-surface p-4 sm:p-5">
      <h2 className="text-lg font-semibold text-text-primary">Check an image</h2>
      <Field label="Image" name="file" type="file" accept="image/png,image/jpeg,image/webp" required className="py-2" />
      <div className="flex flex-col gap-1.5">
        <label htmlFor="check-platform" className="text-sm font-medium text-text-primary">
          Platform (optional)
        </label>
        <select
          id="check-platform"
          name="platform"
          className="h-11 cursor-pointer rounded-lg border border-surface-border bg-surface px-3 text-sm text-text-primary"
        >
          <option value="">Any platform</option>
          {PLATFORMS.map((p) => (
            <option key={p} value={p}>
              {p}
            </option>
          ))}
        </select>
      </div>
      {error && (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      )}
      <Button type="submit" variant="secondary" loading={loading}>
        Check image
      </Button>
      {result && <ResultView result={result} />}
    </form>
  );
}

function ResultView({ result }: { result: Result }) {
  const verdict = VERDICTS[result.verdict];
  return (
    <div role="status" className="flex flex-col gap-2">
      <p className={`rounded-lg px-3 py-2 text-sm font-medium ${verdict.style}`}>{verdict.text}</p>
      {result.matches.length > 0 && (
        <ul className="flex flex-col gap-1 text-sm text-text-secondary">
          {result.matches.map((m, i) => (
            <li key={i} className="break-words">
              {m.label ?? m.source} on {m.platform ?? "any platform"}, {m.usedAt.slice(0, 10)} ({m.score}/64 bits apart)
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
