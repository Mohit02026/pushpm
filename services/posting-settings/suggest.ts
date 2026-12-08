import type { Persona } from "@/app/generated/prisma/client";
import type { PostingSettingsInput } from "./schemas";

export type SettingsSuggestions = Partial<Pick<PostingSettingsInput, "brandContext" | "alwaysHashtags">>;

function topics(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((v): v is string => typeof v === "string") : [];
}

function slugify(name: string): string {
  return name.replace(/[^A-Za-z0-9]+/g, "").toLowerCase().slice(0, 40);
}

function composeContext(persona: Persona): string {
  const parts = [persona.description, persona.contextSummary, persona.userProfile]
    .map((part) => part.trim())
    .filter(Boolean);
  const list = topics(persona.contentTopics);
  if (list.length > 0) parts.push(`Topics: ${list.join(", ")}.`);
  return parts.join("\n\n").slice(0, 3000);
}

// Pure and deterministic: only restates what the persona already says, for fields the user left empty.
export function suggestSettingsFromPersona(
  persona: Persona,
  current: Pick<PostingSettingsInput, "brandContext" | "alwaysHashtags">,
): SettingsSuggestions {
  const suggestions: SettingsSuggestions = {};
  if (current.brandContext.trim() === "") {
    const context = composeContext(persona);
    if (context) suggestions.brandContext = context;
  }
  if (current.alwaysHashtags.length === 0) {
    const tag = slugify(persona.name);
    if (tag) suggestions.alwaysHashtags = [tag];
  }
  return suggestions;
}
