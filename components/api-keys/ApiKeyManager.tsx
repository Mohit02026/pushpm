"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Key, Copy, Check } from "lucide-react";
import { Button } from "@/components/ui/Button";

export function ApiKeyManager({
  personaId,
  existingKeyPrefix,
}: {
  personaId: string;
  existingKeyPrefix: string | null;
}) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [revealedKey, setRevealedKey] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  async function handleCreate() {
    setLoading(true);
    const res = await fetch(`/api/personas/${personaId}/api-key`, { method: "POST" });
    const body = await res.json();
    setLoading(false);
    setRevealedKey(body.rawKey);
    router.refresh();
  }

  async function handleRevoke() {
    const confirmed = window.confirm("Revoke this API key? Anything using it will stop working.");
    if (!confirmed) return;

    setLoading(true);
    await fetch(`/api/personas/${personaId}/api-key`, { method: "DELETE" });
    setLoading(false);
    setRevealedKey(null);
    router.refresh();
  }

  async function handleCopy() {
    if (!revealedKey) return;
    await navigator.clipboard.writeText(revealedKey);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  if (revealedKey) {
    return (
      <div className="flex flex-col gap-3 rounded-lg border border-warning/40 bg-surface p-5">
        <p className="text-sm font-medium text-warning">
          Copy this key now — you won&apos;t be able to see it again.
        </p>
        <div className="flex items-center gap-2">
          <code className="flex-1 truncate rounded-lg bg-background px-3 py-2 text-sm text-text-primary">
            {revealedKey}
          </code>
          <Button variant="secondary" onClick={handleCopy}>
            {copied ? <Check className="h-4 w-4" aria-hidden /> : <Copy className="h-4 w-4" aria-hidden />}
            {copied ? "Copied" : "Copy"}
          </Button>
        </div>
        <Button variant="danger" loading={loading} onClick={handleRevoke} className="w-fit">
          Revoke Key
        </Button>
      </div>
    );
  }

  if (existingKeyPrefix) {
    return (
      <div className="flex items-center justify-between gap-3 rounded-lg border border-surface-border bg-surface p-5">
        <div>
          <p className="font-medium text-text-primary">{existingKeyPrefix}••••••••••••••••</p>
          <p className="text-sm text-text-secondary">Use this key to authenticate API requests</p>
        </div>
        <Button variant="danger" loading={loading} onClick={handleRevoke}>
          Revoke Key
        </Button>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center gap-3 rounded-lg border border-surface-border bg-surface p-10 text-center">
      <Key className="h-8 w-8 text-text-secondary" aria-hidden />
      <p className="font-semibold text-text-primary">No API Key</p>
      <p className="text-sm text-text-secondary">
        Create an API key to access your content from external applications and services.
      </p>
      <Button loading={loading} onClick={handleCreate}>
        Create API Key
      </Button>
    </div>
  );
}
