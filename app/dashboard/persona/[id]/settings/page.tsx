import { notFound, redirect } from "next/navigation";
import { getSession } from "@/services/auth/session";
import { getPersona, PersonaNotFoundError } from "@/services/persona";
import type { PersonaInput } from "@/services/persona/schemas";
import { PersonaForm } from "@/components/persona/PersonaForm";
import { DeletePersonaButton } from "@/components/persona/DeletePersonaButton";

export default async function PersonaSettingsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const session = await getSession();
  if (!session) redirect("/login");

  const { id } = await params;

  let persona;
  try {
    persona = await getPersona(session.userId, id);
  } catch (err) {
    if (err instanceof PersonaNotFoundError) notFound();
    throw err;
  }

  const initialValue: PersonaInput = {
    name: persona.name,
    description: persona.description,
    avatarUrl: persona.avatarUrl ?? "",
    contextSummary: persona.contextSummary,
    userProfile: persona.userProfile,
    keyTraits: persona.keyTraits as string[],
    primaryInterests: persona.primaryInterests as string[],
    professionalSkills: persona.professionalSkills as string[],
    personalInterests: persona.personalInterests as string[],
    learningAreas: persona.learningAreas as string[],
    contentTopics: persona.contentTopics as string[],
    contentFormats: persona.contentFormats as string[],
    generationGuidelines: persona.generationGuidelines as string[],
    preferredTone: persona.preferredTone as PersonaInput["preferredTone"],
    detailLevel: persona.detailLevel as PersonaInput["detailLevel"],
    formalityLevel: persona.formalityLevel as PersonaInput["formalityLevel"],
    contentComplexity: persona.contentComplexity as PersonaInput["contentComplexity"],
  };

  return (
    <main className="flex flex-1 flex-col gap-6 p-8">
      <div>
        <h1 className="text-2xl font-semibold text-text-primary">{persona.name}</h1>
        <p className="text-text-secondary">{persona.description}</p>
      </div>

      <div className="max-w-2xl">
        <PersonaForm personaId={persona.id} initialValue={initialValue} />
      </div>

      <div className="max-w-2xl rounded-lg border border-danger/40 bg-surface p-5">
        <h2 className="text-lg font-semibold text-text-primary">Danger Zone</h2>
        <p className="mb-4 text-sm text-text-secondary">
          Permanently delete this persona and all associated content.
        </p>
        <DeletePersonaButton personaId={persona.id} personaName={persona.name} />
      </div>
    </main>
  );
}
