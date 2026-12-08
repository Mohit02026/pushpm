"use client";

import { FormEvent, useState } from "react";
import { Wand2 } from "lucide-react";
import { Button } from "@/components/ui/Button";
import type { PostingSettingsInput } from "@/services/posting-settings/schemas";
import type { SettingsSuggestions } from "@/services/posting-settings/suggest";
import { BrandVoiceSection } from "./BrandVoiceSection";
import { ImagesSection } from "./ImagesSection";
import { ScheduleSection } from "./ScheduleSection";
import type { SetField } from "./types";

type PostingSettingsFormProps = {
  personaId: string;
  initialValue: PostingSettingsInput;
  suggestions: SettingsSuggestions;
};

export function PostingSettingsForm({ personaId, initialValue, suggestions }: PostingSettingsFormProps) {
  const [values, setValues] = useState(initialValue);
  const [savedValues, setSavedValues] = useState(initialValue);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [filled, setFilled] = useState(false);

  const dirty = JSON.stringify(values) !== JSON.stringify(savedValues);
  const canFill = !filled && Object.keys(suggestions).length > 0;

  const setField: SetField = (key, value) => {
    setSaved(false);
    setValues((prev) => ({ ...prev, [key]: value }));
  };

  function fillFromPersona() {
    setSaved(false);
    setFilled(true);
    setValues((prev) => ({
      ...prev,
      brandContext: prev.brandContext.trim() === "" ? (suggestions.brandContext ?? "") : prev.brandContext,
      alwaysHashtags: prev.alwaysHashtags.length === 0 ? (suggestions.alwaysHashtags ?? []) : prev.alwaysHashtags,
    }));
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSaved(false);
    setLoading(true);
    try {
      const res = await fetch(`/api/personas/${personaId}/posting-settings`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({ error: "Something went wrong" }));
        setError(body.error);
        return;
      }
      const body = await res.json();
      setValues(body.settings);
      setSavedValues(body.settings);
      setSaved(true);
    } catch {
      setError("Something went wrong");
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold text-text-primary">Posting settings</h1>
        <p className="text-sm text-text-secondary">
          Everything company-specific lives here, so each persona gets its own voice and look.
        </p>
      </div>
      <div>
        <Button type="button" variant="secondary" disabled={!canFill} onClick={fillFromPersona}>
          <Wand2 className="h-4 w-4" aria-hidden />
          Fill empty fields from this persona
        </Button>
      </div>
      <ScheduleSection values={values} setField={setField} />
      <BrandVoiceSection values={values} setField={setField} />
      <ImagesSection values={values} setField={setField} />
      <div className="sticky bottom-0 -mx-4 flex flex-wrap items-center gap-3 border-t border-surface-border bg-background px-4 py-3 sm:mx-0 sm:rounded-lg sm:border">
        <Button type="submit" loading={loading} disabled={!dirty}>
          Save settings
        </Button>
        {dirty && !loading && <p className="text-sm text-warning">Unsaved changes</p>}
        {saved && !dirty && (
          <p role="status" className="text-sm text-success">
            Saved
          </p>
        )}
        {error && (
          <p role="alert" className="text-sm text-danger">
            {error}
          </p>
        )}
      </div>
    </form>
  );
}
