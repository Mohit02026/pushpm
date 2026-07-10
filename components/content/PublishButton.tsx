"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/Button";

export function PublishButton({ personaId, postId }: { personaId: string; postId: string }) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  async function handlePublish() {
    setLoading(true);
    await fetch(`/api/personas/${personaId}/social-posts/${postId}/publish`, { method: "POST" });
    setLoading(false);
    router.refresh();
  }

  return (
    <Button variant="secondary" loading={loading} onClick={handlePublish}>
      Post
    </Button>
  );
}
