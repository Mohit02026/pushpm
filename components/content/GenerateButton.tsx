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

  async function handleClick() {
    setLoading(true);
    await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body ?? {}),
    });
    setLoading(false);
    router.refresh();
  }

  return (
    <Button loading={loading} onClick={handleClick}>
      <Sparkles className="h-4 w-4" aria-hidden />
      {label}
    </Button>
  );
}
