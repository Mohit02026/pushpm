"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Plus } from "lucide-react";

export function AddCreditsButton() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  async function handleAddCredits() {
    setLoading(true);
    await fetch("/api/credits/add", { method: "POST" });
    setLoading(false);
    router.refresh();
  }

  return (
    <button
      type="button"
      onClick={handleAddCredits}
      disabled={loading}
      aria-label="Add credits"
      className="flex h-5 w-5 cursor-pointer items-center justify-center rounded-full text-text-secondary hover:bg-surface-border disabled:opacity-50"
    >
      <Plus className="h-3.5 w-3.5" aria-hidden />
    </button>
  );
}
