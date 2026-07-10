import Link from "next/link";
import { Plus } from "lucide-react";
import { getSession } from "@/services/auth/session";
import { listPersonas } from "@/services/persona";

export default async function AllPersonasPage() {
  const session = await getSession();
  const personas = session ? await listPersonas(session.userId) : [];

  return (
    <main className="flex flex-1 flex-col gap-6 p-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-text-primary">Personas</h1>
          <p className="text-text-secondary">Manage your content creation personas</p>
        </div>
        <Link
          href="/dashboard/persona/new"
          className="flex h-11 items-center gap-2 rounded-lg bg-primary px-5 text-sm font-medium text-white hover:bg-primary/90"
        >
          <Plus className="h-4 w-4" aria-hidden />
          Create Persona
        </Link>
      </div>

      {personas.length === 0 ? (
        <p className="text-text-secondary">
          No personas yet.{" "}
          <Link href="/dashboard/persona/new" className="font-medium text-primary hover:underline">
            Create your first one
          </Link>
          .
        </p>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {personas.map((persona) => (
            <div
              key={persona.id}
              className="flex flex-col gap-3 rounded-lg border border-surface-border bg-surface p-5"
            >
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/20 text-sm font-semibold text-text-primary">
                  {persona.name.slice(0, 2).toUpperCase()}
                </span>
                <div>
                  <p className="font-semibold text-text-primary">{persona.name}</p>
                  <p className="text-sm text-text-secondary">{persona.description}</p>
                </div>
              </div>
              <Link
                href={`/dashboard/persona/${persona.id}/settings`}
                className="flex h-10 items-center justify-center rounded-lg bg-primary px-4 text-sm font-medium text-white hover:bg-primary/90"
              >
                Open
              </Link>
            </div>
          ))}
        </div>
      )}
    </main>
  );
}
