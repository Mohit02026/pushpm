"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ExternalLink, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/Button";

type Source = {
  id: string;
  personaId: string;
  url: string;
  domain: string;
  title: string;
  summary: string;
  status: string;
  addedAt: string;
};

export function SourceCard({ source }: { source: Source }) {
  const router = useRouter();
  const [scraping, setScraping] = useState(false);
  const [deleting, setDeleting] = useState(false);

  async function handleScrape() {
    setScraping(true);
    await fetch(`/api/personas/${source.personaId}/sources/${source.id}/scrape`, {
      method: "POST",
    });
    setScraping(false);
    router.refresh();
  }

  async function handleDelete() {
    const confirmed = window.confirm(`Remove "${source.title}" as a content source?`);
    if (!confirmed) return;

    setDeleting(true);
    await fetch(`/api/personas/${source.personaId}/sources/${source.id}`, {
      method: "DELETE",
    });
    router.refresh();
  }

  return (
    <div className="flex flex-col gap-3 rounded-lg border border-surface-border bg-surface p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="font-semibold text-text-primary">{source.title}</p>
          <a
            href={source.url}
            target="_blank"
            rel="noreferrer"
            className="flex items-center gap-1 text-sm text-text-secondary hover:text-primary"
          >
            {source.domain}
            <ExternalLink className="h-3 w-3" aria-hidden />
          </a>
        </div>
        <button
          type="button"
          onClick={handleDelete}
          disabled={deleting}
          aria-label={`Remove ${source.title}`}
          className="flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-lg text-text-secondary hover:bg-danger/10 hover:text-danger disabled:opacity-50"
        >
          <Trash2 className="h-4 w-4" aria-hidden />
        </button>
      </div>
      <p className="text-sm text-text-secondary">{source.summary}</p>
      <div className="flex items-center gap-3">
        <span className="flex items-center gap-1.5 text-xs text-text-secondary">
          <span className="h-2 w-2 rounded-full bg-success" aria-hidden />
          {source.status === "active" ? "Active" : source.status}
        </span>
        <Button variant="secondary" loading={scraping} onClick={handleScrape} className="ml-auto">
          Scrape Now
        </Button>
      </div>
    </div>
  );
}
