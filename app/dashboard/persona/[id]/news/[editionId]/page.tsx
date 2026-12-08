import { orNotFound } from "../../orNotFound";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { getSession } from "@/services/auth/session";
import { getEdition, EditionNotFoundError } from "@/services/news";

type NewsItem = { category: string; headline: string; summary: string };

export default async function NewsEditionPage({
  params,
}: {
  params: Promise<{ id: string; editionId: string }>;
}) {
  const { id, editionId } = await params;
  const session = await getSession();
  if (!session) notFound();

  let edition;
  try {
    edition = await orNotFound(getEdition(session.userId, id, editionId));
  } catch (err) {
    if (err instanceof EditionNotFoundError) notFound();
    throw err;
  }

  const items = edition.items as NewsItem[];

  return (
    <main className="flex flex-1 flex-col gap-6 p-8">
      <Link
        href={`/dashboard/persona/${id}/news`}
        className="flex w-fit items-center gap-1.5 text-sm text-text-secondary hover:text-text-primary"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden />
        Back
      </Link>

      <div>
        <p className="text-sm text-text-secondary">
          {new Date(edition.generatedAt).toLocaleDateString()}
        </p>
        <h1 className="text-2xl font-semibold text-text-primary">Daily News Digest</h1>
      </div>

      {items.length === 0 ? (
        <p className="text-text-secondary">No news for this category</p>
      ) : (
        <div className="flex flex-col gap-4">
          {items.map((item, index) => (
            <div
              key={index}
              className="rounded-lg border border-surface-border bg-surface p-5"
            >
              <span className="text-xs font-medium uppercase tracking-wide text-primary">
                {item.category}
              </span>
              <p className="mt-1 font-semibold text-text-primary">{item.headline}</p>
              <p className="text-sm text-text-secondary">{item.summary}</p>
            </div>
          ))}
        </div>
      )}
    </main>
  );
}
