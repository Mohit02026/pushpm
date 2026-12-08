import { orNotFound } from "../orNotFound";
import { getSession } from "@/services/auth/session";
import { listConnections } from "@/services/social-connections";
import { ConnectionCard } from "@/components/social-connections/ConnectionCard";

export default async function SocialConnectionsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const session = await getSession();
  const connections = session ? await orNotFound(listConnections(session.userId, id)) : [];

  return (
    <main className="flex flex-1 flex-col gap-6 p-8">
      <div>
        <h1 className="text-2xl font-semibold text-text-primary">Social Platforms</h1>
        <p className="text-text-secondary">
          Connect your social media accounts to enable post publishing and analytics tracking.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {connections.map((connection) => (
          <ConnectionCard key={connection.platform} personaId={id} {...connection} />
        ))}
      </div>
    </main>
  );
}
