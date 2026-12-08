import { prisma } from "@/lib/prisma";
import { getPersona } from "@/services/persona";
import { EMPTY_POSTING_SETTINGS, loadPostingSettings } from "./load";
import type { PostingSettingsInput } from "./schemas";
import { suggestSettingsFromPersona, type SettingsSuggestions } from "./suggest";

export { suggestSettingsFromPersona } from "./suggest";
export type { SettingsSuggestions } from "./suggest";

export const DEFAULT_POSTING_SETTINGS: PostingSettingsInput = EMPTY_POSTING_SETTINGS as PostingSettingsInput;

export async function getPostingSettings(
  userId: string,
  personaId: string,
): Promise<PostingSettingsInput> {
  await getPersona(userId, personaId);
  return (await loadPostingSettings(personaId)) as PostingSettingsInput;
}

export async function getPostingSettingsWithSuggestions(
  userId: string,
  personaId: string,
): Promise<{ settings: PostingSettingsInput; suggestions: SettingsSuggestions }> {
  const persona = await getPersona(userId, personaId);
  const settings = (await loadPostingSettings(personaId)) as PostingSettingsInput;
  return { settings, suggestions: suggestSettingsFromPersona(persona, settings) };
}

export async function savePostingSettings(
  userId: string,
  personaId: string,
  input: PostingSettingsInput,
): Promise<PostingSettingsInput> {
  await getPersona(userId, personaId);
  await prisma.postingSettings.upsert({
    where: { personaId },
    create: { personaId, ...input },
    update: input,
  });
  return input;
}
