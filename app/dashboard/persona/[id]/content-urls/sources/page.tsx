import { orNotFound } from "../../orNotFound";
import { getSession } from "@/services/auth/session";
import { listSources } from "@/services/content-urls";
import { AddSourceForm } from "@/components/content-urls/AddSourceForm";
import { SourceCard } from "@/components/content-urls/SourceCard";

export default async function ContentUrlSourcesPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const session = await getSession();
  const sources = session ? await orNotFound(listSources(session.userId, id)) : [];

  return (
    <main className="flex flex-1 flex-col gap-6 p-8">
      <div>
        <h1 className="text-2xl font-semibold text-text-primary">Content URLs</h1>
        <p className="text-text-secondary">
          Manage URLs you want to receive daily personalized content from
        </p>
      </div>

      <div className="max-w-xl">
        <AddSourceForm personaId={id} />
      </div>

      {sources.length === 0 ? (
        <p className="text-text-secondary">No sources added yet.</p>
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {sources.map((source) => (
            <SourceCard
              key={source.id}
              source={{
                ...source,
                addedAt: source.addedAt.toISOString(),
              }}
            />
          ))}
        </div>
      )}
    </main>
  );
}
