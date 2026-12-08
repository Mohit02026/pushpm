"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Trash2 } from "lucide-react";

export type RegistryRow = {
  id: string;
  source: string;
  platform: string | null;
  label: string | null;
  usedAt: string;
  captionPreview: string | null;
  thumb?: string | null;
};

function formatDate(iso: string) {
  return new Date(iso).toISOString().slice(0, 16).replace("T", " ") + " UTC";
}

function Row({ row, personaId }: { row: RegistryRow; personaId: string }) {
  const router = useRouter();
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const name = row.label ?? row.captionPreview?.slice(0, 40) ?? "this entry";

  async function handleDelete() {
    if (!window.confirm(`Remove "${name}" from used media? The image can then be reused.`)) return;
    setDeleting(true);
    setError(null);
    const res = await fetch(`/api/personas/${personaId}/used-media/${row.id}`, { method: "DELETE" });
    setDeleting(false);
    if (!res.ok) {
      setError("Could not remove this entry");
      return;
    }
    router.refresh();
  }

  return (
    <li className="flex flex-col gap-3 rounded-lg border border-surface-border bg-surface p-4 sm:flex-row sm:items-start sm:gap-4">
      {row.thumb && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={row.thumb} alt={row.label ?? "Used image"} className="h-28 w-28 shrink-0 rounded-md border border-surface-border object-cover" />
      )}
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-full bg-primary/15 px-2 py-0.5 text-xs font-medium capitalize text-primary">
            {row.platform ?? "any platform"}
          </span>
          <span className="rounded-full bg-surface-border px-2 py-0.5 text-xs font-medium capitalize text-text-secondary">
            {row.source}
          </span>
          <time dateTime={row.usedAt} className="text-xs text-text-secondary">
            {formatDate(row.usedAt)}
          </time>
        </div>
        {row.label && <p className="break-words font-medium text-text-primary">{row.label}</p>}
        {row.captionPreview && <p className="break-words text-sm text-text-secondary">{row.captionPreview}</p>}
        {error && (
          <p role="alert" className="text-sm text-danger">
            {error}
          </p>
        )}
      </div>
      <button
        type="button"
        onClick={handleDelete}
        disabled={deleting}
        aria-label={`Remove ${name}`}
        className="flex h-11 w-full shrink-0 cursor-pointer items-center justify-center rounded-lg border border-surface-border text-text-secondary sm:w-11 sm:border-0 hover:bg-danger/10 hover:text-danger disabled:opacity-50"
      >
        <Trash2 className="h-4 w-4" aria-hidden />
      </button>
    </li>
  );
}

export function RegistryList({ personaId, rows }: { personaId: string; rows: RegistryRow[] }) {
  if (rows.length === 0) {
    return <p className="text-text-secondary">No used media recorded yet.</p>;
  }
  return (
    <ul className="flex flex-col gap-3">
      {rows.map((row) => (
        <Row key={row.id} row={row} personaId={personaId} />
      ))}
    </ul>
  );
}
