import { PersonaForm } from "@/components/persona/PersonaForm";

export default function NewPersonaPage() {
  return (
    <main className="flex flex-1 flex-col gap-6 p-8">
      <div>
        <h1 className="text-2xl font-semibold text-text-primary">Create New Persona</h1>
        <p className="text-text-secondary">
          Define the brand, voice, and context this persona will generate content for.
        </p>
      </div>
      <div className="max-w-2xl">
        <PersonaForm />
      </div>
    </main>
  );
}
