"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Zap, Plus } from "lucide-react";

export function CreditCounter({ credits }: { credits: number }) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  async function handleAddCredits() {
    setLoading(true);
    await fetch("/api/credits/add", { method: "POST" });
    setLoading(false);
    router.refresh();
  }

  return (
    <div className="flex items-center gap-1 rounded-full bg-background px-3 py-1.5 text-sm text-text-primary">
      <Zap className="h-4 w-4 text-warning" aria-hidden />
      <span className="font-mono">{credits.toLocaleString()}</span>
      <button
        type="button"
        onClick={handleAddCredits}
        disabled={loading}
        aria-label="Add credits"
        className="flex h-5 w-5 cursor-pointer items-center justify-center rounded-full text-text-secondary hover:bg-surface-border disabled:opacity-50"
      >
        <Plus className="h-3.5 w-3.5" aria-hidden />
      </button>
    </div>
  );
}
