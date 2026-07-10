"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/Button";

export function DeletePersonaButton({ personaId, personaName }: { personaId: string; personaName: string }) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  async function handleDelete() {
    const confirmed = window.confirm(
      `Permanently delete "${personaName}" and all associated content? This cannot be undone.`
    );
    if (!confirmed) return;

    setLoading(true);
    await fetch(`/api/personas/${personaId}`, { method: "DELETE" });
    router.push("/dashboard/persona");
    router.refresh();
  }

  return (
    <Button variant="danger" loading={loading} onClick={handleDelete}>
      Delete Persona
    </Button>
  );
}
