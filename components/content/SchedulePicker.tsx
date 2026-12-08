"use client";

import { useState } from "react";
import { CalendarClock } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { localToUtc, MAX_HORIZON_DAYS, MIN_LEAD_MINUTES } from "@/services/social-posts/time";
import { RepeatNotice } from "./RepeatNotice";
import { useScheduleAction } from "./useScheduleAction";

type Props = {
  personaId: string;
  postId: string;
  timezone: string;
  mode: "schedule" | "reschedule";
  initial?: string;
};

function utcPreview(value: string, timezone: string) {
  if (!value) return null;
  try {
    return `${localToUtc(value, timezone).toISOString().slice(0, 16).replace("T", " ")} UTC`;
  } catch {
    return null;
  }
}

export function SchedulePicker({ personaId, postId, timezone, mode, initial = "" }: Props) {
  const rescheduling = mode === "reschedule";
  const [open, setOpen] = useState(!rescheduling);
  const [value, setValue] = useState(initial);
  const path = rescheduling ? "reschedule" : "publish";
  const action = useScheduleAction(`/api/personas/${personaId}/social-posts/${postId}/${path}`);
  const preview = utcPreview(value, timezone);
  const inputId = `schedule-${postId}`;

  if (!open) {
    return (
      <Button variant="secondary" className="w-full sm:w-auto" onClick={() => setOpen(true)}>
        <CalendarClock className="h-4 w-4" aria-hidden />
        Reschedule
      </Button>
    );
  }

  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={inputId} className="text-xs font-medium text-text-secondary">
        {rescheduling ? "New time" : "Schedule for"} ({timezone})
      </label>
      <input
        id={inputId}
        type="datetime-local"
        value={value}
        onChange={(event) => setValue(event.target.value)}
        className="h-10 w-full min-w-0 rounded-lg border border-surface-border bg-surface px-2 text-sm text-text-primary"
      />
      <p className="text-xs text-text-secondary">
        {preview ? `Goes out at ${preview}` : `At least ${MIN_LEAD_MINUTES} minutes ahead, within ${MAX_HORIZON_DAYS} days`}
      </p>
      <Button loading={action.loading} disabled={!preview} onClick={() => action.run({ scheduledAt: value })}>
        {rescheduling ? "Move to this time" : "Schedule"}
      </Button>
      <RepeatNotice
        error={action.error}
        canOverride={action.canOverride}
        loading={action.loading}
        onPostAnyway={action.postAnyway}
      />
    </div>
  );
}
