"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Sparkles } from "lucide-react";
import { Button } from "@/components/ui/Button";

export function GenerateButton({
  endpoint,
  label = "Generate New",
  body,
}: {
  endpoint: string;
  label?: string;
  body?: Record<string, unknown>;
}) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleClick() {
    setError(null);
    setLoading(true);
    const res = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body ?? {}),
    });
    setLoading(false);

    if (!res.ok) {
      const responseBody = await res.json().catch(() => ({ error: "Something went wrong" }));
      setError(responseBody.error);
      return;
    }

    router.refresh();
  }

  return (
    <div className="flex flex-col gap-1">
      <Button loading={loading} onClick={handleClick}>
        <Sparkles className="h-4 w-4" aria-hidden />
        {label}
      </Button>
      {error && (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      )}
    </div>
  );
}
