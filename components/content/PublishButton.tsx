"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/Button";

export function PublishButton({ personaId, postId }: { personaId: string; postId: string }) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handlePublish() {
    setError(null);
    setLoading(true);
    const res = await fetch(`/api/personas/${personaId}/social-posts/${postId}/publish`, {
      method: "POST",
    });
    setLoading(false);

    if (!res.ok) {
      const body = await res.json().catch(() => ({ error: "Something went wrong" }));
      setError(body.error);
      return;
    }

    router.refresh();
  }

  return (
    <div className="flex flex-col gap-1">
      <Button variant="secondary" loading={loading} onClick={handlePublish}>
        Post
      </Button>
      {error && (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      )}
    </div>
  );
}
