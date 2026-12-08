import { orNotFound } from "../orNotFound";
import Link from "next/link";
import { getSession } from "@/services/auth/session";
import { listEditions } from "@/services/news";
import { GenerateButton } from "@/components/content/GenerateButton";

export default async function NewsPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const session = await getSession();
  const editions = session ? await orNotFound(listEditions(session.userId, id)) : [];

  return (
    <main className="flex flex-1 flex-col gap-6 p-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-text-primary">Daily News</h1>
          <p className="text-text-secondary">
            Browse and generate daily news editions ({editions.length} editions)
          </p>
        </div>
        <GenerateButton endpoint={`/api/personas/${id}/news`} label="Generate" />
      </div>

      {editions.length === 0 ? (
        <p className="text-text-secondary">No editions yet. Generate today&apos;s edition.</p>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {editions.map((edition) => (
            <Link
              key={edition.id}
              href={`/dashboard/persona/${id}/news/${edition.id}`}
              className="flex flex-col gap-3 rounded-lg border border-surface-border bg-surface p-5 transition-colors duration-200 hover:border-primary"
            >
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-1.5 text-xs font-medium text-success">
                  <span className="h-1.5 w-1.5 rounded-full bg-current" aria-hidden />
                  Completed
                </span>
                <span className="text-xs text-text-secondary">
                  {new Date(edition.generatedAt).toLocaleDateString()}
                </span>
              </div>
              <p className="font-semibold text-text-primary">
                Generated at {new Date(edition.generatedAt).toLocaleTimeString()}
              </p>
              <div className="grid grid-cols-3 gap-2 text-center text-xs text-text-secondary">
                <div>
                  <p className="text-lg font-semibold text-text-primary">{edition.itemCount}</p>
                  Items
                </div>
                <div>
                  <p className="text-lg font-semibold text-text-primary">7</p>
                  Categories
                </div>
                <div>
                  <p className="text-lg font-semibold text-text-primary">
                    {(edition.durationMs / 1000).toFixed(1)}s
                  </p>
                  Time
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}
    </main>
  );
}
