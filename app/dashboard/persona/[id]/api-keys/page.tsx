import { orNotFound } from "../orNotFound";
import { headers } from "next/headers";
import { getSession } from "@/services/auth/session";
import { getApiKey } from "@/services/api-keys";
import { ApiKeyManager } from "@/components/api-keys/ApiKeyManager";
import { ApiDocs } from "@/components/api-keys/ApiDocs";

export default async function ApiKeysPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const session = await getSession();
  const existingKey = session ? await orNotFound(getApiKey(session.userId, id)) : null;

  const headerList = await headers();
  const host = headerList.get("host") ?? "localhost:3000";
  const protocol = host.startsWith("localhost") ? "http" : "https";

  return (
    <main className="flex flex-1 flex-col gap-6 p-8">
      <div>
        <h1 className="text-2xl font-semibold text-text-primary">API Keys</h1>
        <p className="text-text-secondary">
          Manage API keys and access your content programmatically.
        </p>
      </div>

      <div className="max-w-2xl">
        <h2 className="mb-2 text-lg font-semibold text-text-primary">Your API Key</h2>
        <ApiKeyManager personaId={id} existingKeyPrefix={existingKey?.keyPrefix ?? null} />
      </div>

      <div className="max-w-2xl border-t border-surface-border pt-6">
        <ApiDocs baseUrl={`${protocol}://${host}`} />
      </div>
    </main>
  );
}
