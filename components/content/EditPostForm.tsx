"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Pencil } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Textarea } from "@/components/ui/Textarea";

type Props = { personaId: string; postId: string; hook: string; body: string; hashtags: string[] };

function parseTags(text: string) {
  return text
    .split(/[\s,]+/)
    .map((tag) => tag.replace(/^#/, ""))
    .filter(Boolean);
}

export function EditPostForm({ personaId, postId, hook, body, hashtags }: Props) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState({ hook, body, tags: hashtags.map((tag) => `#${tag}`).join(" ") });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save() {
    setError(null);
    setLoading(true);
    const res = await fetch(`/api/personas/${personaId}/social-posts/${postId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ hook: draft.hook, body: draft.body, hashtags: parseTags(draft.tags) }),
    }).catch(() => null);
    setLoading(false);
    if (!res?.ok) {
      const failure = await res?.json().catch(() => null);
      setError(failure?.error ?? "Something went wrong");
      return;
    }
    setOpen(false);
    router.refresh();
  }

  if (!open) {
    return (
      <Button variant="secondary" className="w-full sm:w-auto" onClick={() => setOpen(true)}>
        <Pencil className="h-4 w-4" aria-hidden />
        Edit text
      </Button>
    );
  }

  return (
    <div className="flex flex-col gap-2">
      <Textarea
        label="Opening line"
        name={`hook-${postId}`}
        rows={2}
        value={draft.hook}
        onChange={(event) => setDraft({ ...draft, hook: event.target.value })}
      />
      <Textarea
        label="Caption"
        name={`body-${postId}`}
        rows={8}
        value={draft.body}
        onChange={(event) => setDraft({ ...draft, body: event.target.value })}
      />
      <Textarea
        label="Hashtags"
        name={`tags-${postId}`}
        rows={2}
        value={draft.tags}
        onChange={(event) => setDraft({ ...draft, tags: event.target.value })}
      />
      {error && (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        <Button loading={loading} onClick={save}>
          Save
        </Button>
        <Button variant="secondary" onClick={() => setOpen(false)}>
          Cancel
        </Button>
      </div>
    </div>
  );
}
