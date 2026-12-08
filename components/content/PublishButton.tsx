"use client";

import { Button } from "@/components/ui/Button";
import { RepeatNotice } from "./RepeatNotice";
import { useScheduleAction } from "./useScheduleAction";

export function PublishButton({ personaId, postId, delayed }: { personaId: string; postId: string; delayed: boolean }) {
  const action = useScheduleAction(`/api/personas/${personaId}/social-posts/${postId}/publish`);

  return (
    <div className="flex flex-col gap-1">
      <Button variant="secondary" loading={action.loading} onClick={() => action.run({})}>
        {delayed ? "Post in a few minutes" : "Post now"}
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
