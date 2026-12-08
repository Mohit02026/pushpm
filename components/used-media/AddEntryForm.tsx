"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/Button";
import { Field } from "@/components/ui/Field";
import { Select } from "@/components/ui/Select";
import { Textarea } from "@/components/ui/Textarea";
import { PLATFORMS } from "./platforms";

const ACCEPT = "image/png,image/jpeg,image/webp";

export function AddEntryForm({ personaId }: { personaId: string }) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const local = String(data.get("usedAt") ?? "");
    if (!local) {
      setError("Choose a date and time");
      return;
    }
    data.set("usedAt", `${local}:00Z`);

    setError(null);
    setLoading(true);
    const res = await fetch(`/api/personas/${personaId}/used-media`, { method: "POST", body: data });
    setLoading(false);

    if (!res.ok) {
      const body = await res.json().catch(() => ({ error: "Could not save the entry" }));
      setError(body.error);
      return;
    }
    form.reset();
    router.refresh();
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4 rounded-lg border border-surface-border bg-surface p-4 sm:p-5">
      <h2 className="text-lg font-semibold text-text-primary">Add a post scheduled elsewhere</h2>
      <Field label="Image" name="file" type="file" accept={ACCEPT} required className="py-2" />
      <Select label="Platform" name="platform" options={PLATFORMS} />
      <Textarea label="Caption" name="caption" rows={3} maxLength={5000} placeholder="Caption that was or will be posted" />
      <div className="flex flex-col gap-1">
        <Field label="Date and time" name="usedAt" type="datetime-local" required />
        <p className="text-xs text-text-secondary">Interpreted as UTC, not your local time zone.</p>
      </div>
      <Field label="Label (optional)" name="label" maxLength={120} placeholder="e.g. Spring launch carousel" />
      {error && (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      )}
      <Button type="submit" loading={loading}>
        Add to registry
      </Button>
    </form>
  );
}
