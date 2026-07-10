"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/Button";
import { Field } from "@/components/ui/Field";
import { Textarea } from "@/components/ui/Textarea";
import { Select } from "@/components/ui/Select";
import { TagInput } from "@/components/ui/TagInput";
import {
  preferredToneOptions,
  detailLevelOptions,
  formalityLevelOptions,
  contentComplexityOptions,
  type PersonaInput,
} from "@/services/persona/schemas";

const emptyPersona: PersonaInput = {
  name: "",
  description: "",
  avatarUrl: "",
  contextSummary: "",
  userProfile: "",
  keyTraits: [],
  primaryInterests: [],
  professionalSkills: [],
  personalInterests: [],
  learningAreas: [],
  contentTopics: [],
  contentFormats: [],
  generationGuidelines: [],
  preferredTone: "creative",
  detailLevel: "balanced",
  formalityLevel: "semi-formal",
  contentComplexity: "intermediate",
};

type PersonaFormProps = {
  personaId?: string;
  initialValue?: PersonaInput;
};

export function PersonaForm({ personaId, initialValue }: PersonaFormProps) {
  const router = useRouter();
  const [values, setValues] = useState<PersonaInput>(initialValue ?? emptyPersona);
  const [loading, setLoading] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  function setField<K extends keyof PersonaInput>(key: K, value: PersonaInput[K]) {
    setValues((prev) => ({ ...prev, [key]: value }));
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);
    setLoading(true);

    const url = personaId ? `/api/personas/${personaId}` : "/api/personas";
    const method = personaId ? "PUT" : "POST";

    const res = await fetch(url, {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(values),
    });

    setLoading(false);

    if (!res.ok) {
      const body = await res.json().catch(() => ({ error: "Something went wrong" }));
      setFormError(body.error);
      return;
    }

    const persona = await res.json();
    router.push(`/dashboard/persona/${persona.id}/settings`);
    router.refresh();
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-8">
      <section className="flex flex-col gap-4">
        <h2 className="text-lg font-semibold text-text-primary">Basic Information</h2>
        <Field
          label="Name"
          name="name"
          value={values.name}
          onChange={(e) => setField("name", e.target.value)}
          required
        />
        <Field
          label="Description"
          name="description"
          value={values.description}
          onChange={(e) => setField("description", e.target.value)}
          placeholder="Brief description of this persona's expertise and style"
          required
        />
        <Field
          label="Avatar URL"
          name="avatarUrl"
          type="url"
          value={values.avatarUrl}
          onChange={(e) => setField("avatarUrl", e.target.value)}
          placeholder="https://..."
        />
      </section>

      <section className="flex flex-col gap-4">
        <h2 className="text-lg font-semibold text-text-primary">Context &amp; Profile</h2>
        <Textarea
          label="Context Summary"
          name="contextSummary"
          value={values.contextSummary}
          onChange={(e) => setField("contextSummary", e.target.value)}
          placeholder="Describe the brand/business this persona represents"
          required
        />
        <Textarea
          label="User Profile"
          name="userProfile"
          value={values.userProfile}
          onChange={(e) => setField("userProfile", e.target.value)}
          placeholder="You are the owner/marketing lead for..."
          required
        />
        <TagInput
          label="Key Traits"
          name="keyTraits"
          value={values.keyTraits}
          onChange={(tags) => setField("keyTraits", tags)}
        />
        <TagInput
          label="Primary Interests"
          name="primaryInterests"
          value={values.primaryInterests}
          onChange={(tags) => setField("primaryInterests", tags)}
        />
        <TagInput
          label="Professional Skills"
          name="professionalSkills"
          value={values.professionalSkills}
          onChange={(tags) => setField("professionalSkills", tags)}
        />
        <TagInput
          label="Personal Interests"
          name="personalInterests"
          value={values.personalInterests}
          onChange={(tags) => setField("personalInterests", tags)}
        />
        <TagInput
          label="Learning Areas"
          name="learningAreas"
          value={values.learningAreas}
          onChange={(tags) => setField("learningAreas", tags)}
        />
        <TagInput
          label="Content Topics"
          name="contentTopics"
          value={values.contentTopics}
          onChange={(tags) => setField("contentTopics", tags)}
        />

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Select
            label="Preferred Tone"
            name="preferredTone"
            options={preferredToneOptions}
            value={values.preferredTone}
            onChange={(e) => setField("preferredTone", e.target.value as PersonaInput["preferredTone"])}
          />
          <Select
            label="Detail Level"
            name="detailLevel"
            options={detailLevelOptions}
            value={values.detailLevel}
            onChange={(e) => setField("detailLevel", e.target.value as PersonaInput["detailLevel"])}
          />
          <Select
            label="Formality Level"
            name="formalityLevel"
            options={formalityLevelOptions}
            value={values.formalityLevel}
            onChange={(e) => setField("formalityLevel", e.target.value as PersonaInput["formalityLevel"])}
          />
          <Select
            label="Content Complexity"
            name="contentComplexity"
            options={contentComplexityOptions}
            value={values.contentComplexity}
            onChange={(e) =>
              setField("contentComplexity", e.target.value as PersonaInput["contentComplexity"])
            }
          />
        </div>

        <TagInput
          label="Content Formats"
          name="contentFormats"
          value={values.contentFormats}
          onChange={(tags) => setField("contentFormats", tags)}
        />
        <TagInput
          label="Generation Guidelines"
          name="generationGuidelines"
          value={values.generationGuidelines}
          onChange={(tags) => setField("generationGuidelines", tags)}
          helperText="Explicit rules the AI should follow when generating content for this persona"
        />
      </section>

      {formError && (
        <p role="alert" className="text-sm text-danger">
          {formError}
        </p>
      )}

      <Button type="submit" loading={loading} className="w-full sm:w-auto">
        {personaId ? "Save Changes" : "Create Persona"}
      </Button>
    </form>
  );
}
