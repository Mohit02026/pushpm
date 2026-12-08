"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { Modal } from "@/components/ui/Modal";
import { Field } from "@/components/ui/Field";
import { Button } from "@/components/ui/Button";

const GHL_PLATFORMS = ["linkedin", "facebook", "instagram"];

export function ConnectAccountModal({
  personaId,
  platform,
  hasSavedGhl,
  onClose,
}: {
  personaId: string;
  platform: string;
  hasSavedGhl: boolean;
  onClose: () => void;
}) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const viaGhl = GHL_PLATFORMS.includes(platform);

  function buildRequest(data: FormData) {
    if (viaGhl) {
      return {
        url: `/api/personas/${personaId}/social-connections/ghl`,
        payload: {
          platform,
          locationId: data.get("locationId") || undefined,
          token: data.get("token") || undefined,
          ghlUserId: data.get("ghlUserId") || undefined,
        },
      };
    }
    return {
      url: `/api/personas/${personaId}/social-connections`,
      payload: { platform, handle: data.get("handle") },
    };
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setLoading(true);

    const { url, payload } = buildRequest(new FormData(event.currentTarget));
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    setLoading(false);

    if (!res.ok) {
      const body = await res.json().catch(() => ({ error: "Something went wrong" }));
      setError(body.error);
      return;
    }

    router.refresh();
    onClose();
  }

  return (
    <Modal title={`Connect ${platform[0].toUpperCase() + platform.slice(1)}`} onClose={onClose}>
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        {viaGhl ? (
          <>
            <p className="text-sm text-text-secondary">
              {platform[0].toUpperCase() + platform.slice(1)} publishes through GoHighLevel. Connect
              the account in the GoHighLevel Social Planner first.{" "}
              {hasSavedGhl
                ? "Leave the fields blank to reuse the saved GoHighLevel connection."
                : "Every platform in the sub-account connects at once."}
            </p>
            <Field
              label="Location ID"
              name="locationId"
              placeholder="GoHighLevel sub-account ID"
              required={!hasSavedGhl}
              autoFocus
            />
            <Field
              label="Private Integration Token"
              name="token"
              type="password"
              autoComplete="off"
              placeholder="Needs social planner read and write scopes"
              required={!hasSavedGhl}
            />
            <Field label="GoHighLevel User ID (optional)" name="ghlUserId" autoComplete="off" />
          </>
        ) : (
          <Field label="Handle" name="handle" placeholder="@yourbrand" required autoFocus />
        )}
        {error && (
          <p role="alert" className="text-sm text-danger">
            {error}
          </p>
        )}
        <div className="flex justify-end gap-2">
          <Button type="button" variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" loading={loading}>
            Connect Account
          </Button>
        </div>
      </form>
    </Modal>
  );
}
