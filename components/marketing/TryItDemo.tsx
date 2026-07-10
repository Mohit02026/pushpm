"use client";

import { FormEvent, useState } from "react";
import { Sparkles, MessageSquare } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Field } from "@/components/ui/Field";
import { Select } from "@/components/ui/Select";

const NICHES = ["Tech / SaaS", "Lifestyle", "Finance", "Health", "E-commerce", "Education"] as const;

type DemoPost = { hook: string; body: string; hashtags: string[] };

export function TryItDemo() {
  const [mode, setMode] = useState<"personal" | "business">("personal");
  const [handle, setHandle] = useState("");
  const [niche, setNiche] = useState<string>(NICHES[0]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<DemoPost | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setLoading(true);

    const res = await fetch("/api/demo/generate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ mode, handle, niche }),
    });

    setLoading(false);

    if (!res.ok) {
      const body = await res.json().catch(() => ({ error: "Something went wrong" }));
      setError(body.error);
      return;
    }

    setResult(await res.json());
  }

  return (
    <section id="demo" className="mx-auto max-w-4xl px-6 py-20">
      <div className="mb-8 text-center">
        <h2 className="text-2xl font-semibold text-text-primary">Try it now</h2>
        <p className="text-text-secondary">See a real generated post from just a handle and a niche.</p>
      </div>

      <div className="grid grid-cols-1 gap-6 rounded-lg border border-surface-border bg-surface p-6 lg:grid-cols-2">
        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <div className="flex gap-2">
            {(["personal", "business"] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setMode(m)}
                className={`flex h-9 flex-1 items-center justify-center rounded-lg text-sm font-medium capitalize transition-colors duration-200 ${
                  mode === m ? "bg-primary text-white" : "bg-background text-text-secondary"
                }`}
              >
                {m}
              </button>
            ))}
          </div>

          <Field
            label="Handle"
            name="handle"
            value={handle}
            onChange={(e) => setHandle(e.target.value)}
            placeholder="@yourbrand"
            required
          />

          <Select label="Niche" name="niche" options={NICHES} value={niche} onChange={(e) => setNiche(e.target.value)} />

          {error && (
            <p role="alert" className="text-sm text-danger">
              {error}
            </p>
          )}

          <Button type="submit" loading={loading}>
            <Sparkles className="h-4 w-4" aria-hidden />
            Generate Post
          </Button>
        </form>

        <div className="flex flex-col gap-3 rounded-lg border border-surface-border bg-background p-5">
          <p className="text-sm font-medium text-text-secondary">Your post preview</p>
          {result ? (
            <div className="flex flex-col gap-2">
              <p className="font-semibold text-text-primary">{result.hook}</p>
              <p className="whitespace-pre-line text-sm text-text-secondary">{result.body}</p>
              <div className="flex flex-wrap gap-1.5">
                {result.hashtags.map((tag) => (
                  <span key={tag} className="text-xs text-primary">
                    #{tag}
                  </span>
                ))}
              </div>
            </div>
          ) : (
            <div className="flex flex-1 flex-col items-center justify-center gap-2 py-10 text-center">
              <MessageSquare className="h-8 w-8 text-text-secondary" aria-hidden />
              <p className="text-sm text-text-secondary">
                Fill in the form and hit generate to see your AI-crafted post.
              </p>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
