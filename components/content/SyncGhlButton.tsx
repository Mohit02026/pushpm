"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/Button";

export function SyncGhlButton({ personaId }: { personaId: string }) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<{ text: string; failed: boolean } | null>(null);

  async function handleClick() {
    setMessage(null);
    setLoading(true);
    const res = await fetch(`/api/personas/${personaId}/social-posts/sync`, { method: "POST" }).catch(() => null);
    setLoading(false);
    const body = await res?.json().catch(() => null);
    if (!res?.ok) {
      setMessage({ text: body?.error ?? "Something went wrong", failed: true });
      return;
    }
    setMessage({ text: `Imported ${body.imported}, skipped ${body.skipped}`, failed: false });
    router.refresh();
  }

  return (
    <div className="flex w-full flex-col gap-1 sm:w-auto">
      <Button variant="secondary" className="w-full sm:w-auto" loading={loading} onClick={handleClick}>
        <RefreshCw className="h-4 w-4" aria-hidden />
        Sync from GHL
      </Button>
      {message && (
        <p
          role={message.failed ? "alert" : "status"}
          className={`text-sm ${message.failed ? "text-danger" : "text-text-secondary"}`}
        >
          {message.text}
        </p>
      )}
    </div>
  );
}
