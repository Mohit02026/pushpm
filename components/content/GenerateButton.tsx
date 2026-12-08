"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Sparkles } from "lucide-react";
import { Button } from "@/components/ui/Button";

const REPEAT_NOTICE = "Saved, but a caption is close to earlier wording. Edit it before posting.";

function hasRepeatFlag(result: unknown): boolean {
  const items = Array.isArray(result) ? result : [result];
  return items.some((item) => Boolean(item && typeof item === "object" && (item as { repeatFlag?: unknown }).repeatFlag));
}

export function GenerateButton({
  endpoint,
  label = "Generate New",
  body,
  className = "",
}: {
  endpoint: string;
  label?: string;
  body?: Record<string, unknown>;
  className?: string;
}) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  async function handleClick() {
    setError(null);
    setNotice(null);
    setLoading(true);
    const res = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body ?? {}),
    });
    setLoading(false);
    const responseBody = await res.json().catch(() => ({ error: "Something went wrong" }));

    if (!res.ok) {
      setError(responseBody.error);
      return;
    }

    if (hasRepeatFlag(responseBody)) setNotice(REPEAT_NOTICE);
    router.refresh();
  }

  return (
    <div className={`flex min-w-0 flex-col gap-1 ${className}`}>
      <Button className="w-full sm:w-auto" loading={loading} onClick={handleClick}>
        <Sparkles className="h-4 w-4" aria-hidden />
        {label}
      </Button>
      {error && (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      )}
      {notice && (
        <p role="status" className="max-w-xs break-words text-sm text-warning">
          {notice}
        </p>
      )}
    </div>
  );
}
