import { orNotFound } from "../orNotFound";
import { getSession } from "@/services/auth/session";
import { listRegistry } from "@/services/duplicate-check/registry";
import { AddEntryForm } from "@/components/used-media/AddEntryForm";
import { CheckImageTool } from "@/components/used-media/CheckImageTool";
import { RegistryList } from "@/components/used-media/RegistryList";

export default async function UsedMediaPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const session = await getSession();
  const entries = session ? await orNotFound(listRegistry(session.userId, id)) : [];
  const rows = entries.map((e) => ({
    id: e.id,
    source: e.source,
    platform: e.platform,
    label: e.label,
    usedAt: e.usedAt.toISOString(),
    captionPreview: e.captionPreview,
  }));

  return (
    <main className="flex min-w-0 flex-1 flex-col gap-6 p-4 sm:p-8">
      <div>
        <h1 className="text-2xl font-semibold text-text-primary">Used media</h1>
        <p className="text-text-secondary">
          Every image already posted or scheduled. New posts are checked against this list to avoid repeats.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <AddEntryForm personaId={id} />
        <CheckImageTool personaId={id} />
      </div>

      <RegistryList personaId={id} rows={rows} />
    </main>
  );
}
