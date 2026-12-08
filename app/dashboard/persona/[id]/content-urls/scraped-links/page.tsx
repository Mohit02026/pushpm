import { orNotFound } from "../../orNotFound";
import Link from "next/link";
import { Globe } from "lucide-react";
import { getSession } from "@/services/auth/session";
import { listScrapedLinks } from "@/services/content-urls";

export default async function ScrapedLinksPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const session = await getSession();
  const links = session ? await orNotFound(listScrapedLinks(session.userId, id)) : [];

  return (
    <main className="flex flex-1 flex-col gap-6 p-8">
      <div>
        <h1 className="text-2xl font-semibold text-text-primary">Scraped URLs</h1>
        <p className="text-text-secondary">
          Browse links found from your content sources ({links.length} total)
        </p>
      </div>

      {links.length === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-lg border border-surface-border bg-surface p-10 text-center">
          <Globe className="h-8 w-8 text-text-secondary" aria-hidden />
          <p className="font-semibold text-text-primary">No scraped URLs found</p>
          <p className="text-sm text-text-secondary">
            Scrape a content source to see links here
          </p>
          <Link
            href={`/dashboard/persona/${id}/content-urls/sources`}
            className="flex h-11 items-center rounded-lg bg-primary px-5 text-sm font-medium text-white hover:bg-primary/90"
          >
            Go to Content URLs
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {links.map((link) => (
            <a
              key={link.id}
              href={link.url}
              target="_blank"
              rel="noreferrer"
              className="flex flex-col gap-2 rounded-lg border border-surface-border bg-surface p-4 transition-colors duration-200 hover:border-primary"
            >
              <span className="w-fit rounded-full bg-primary/15 px-2 py-0.5 text-xs font-medium text-text-primary">
                {link.type}
              </span>
              <p className="font-semibold text-text-primary">{link.title}</p>
              <p className="text-sm text-text-secondary">{link.snippet}</p>
            </a>
          ))}
        </div>
      )}
    </main>
  );
}
