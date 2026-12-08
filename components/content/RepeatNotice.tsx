"use client";

import { Button } from "@/components/ui/Button";

export function RepeatNotice({
  error,
  canOverride,
  loading,
  onPostAnyway,
}: {
  error: string | null;
  canOverride: boolean;
  loading: boolean;
  onPostAnyway: () => void;
}) {
  if (!error) return null;
  return (
    <div className="flex flex-col gap-2">
      <p role="alert" className="text-sm text-danger">
        {error}
      </p>
      {canOverride && (
        <Button variant="secondary" loading={loading} onClick={onPostAnyway}>
          Post anyway
        </Button>
      )}
    </div>
  );
}
