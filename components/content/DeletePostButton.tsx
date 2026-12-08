"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Trash2 } from "lucide-react";
import { Button } from "@/components/ui/Button";

type Props = {
  personaId: string;
  postId: string;
  platform: string;
  status: string;
  viaGhl: boolean;
};

function confirmMessage({ status, viaGhl, platform }: Props) {
  if (status === "scheduled") return "Cancel this scheduled post? It will not be published.";
  if (status === "published" && viaGhl) {
    return `Remove this post from the app?\n\nIt stays live on ${platform}. To take it down, delete it in the GoHighLevel Social Planner (tick "Delete from the social network")${
      platform === "instagram" ? ", or in the Instagram app, since Instagram does not allow it from GoHighLevel" : ""
    }.`;
  }
  return "Delete this post?";
}

export function DeletePostButton(props: Props) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const cancelling = props.status === "scheduled";

  async function handleDelete() {
    if (!window.confirm(confirmMessage(props))) return;

    setError(null);
    setLoading(true);
    const res = await fetch(`/api/personas/${props.personaId}/social-posts/${props.postId}`, {
      method: "DELETE",
    });
    const body = await res.json().catch(() => ({ error: "Something went wrong" }));
    setLoading(false);

    if (!res.ok) {
      setError(body.error);
      return;
    }
    if (body.stillLive) {
      window.alert(`Removed from the app. The post is still live on ${props.platform}.`);
    }
    router.refresh();
  }

  return (
    <div className="flex flex-col gap-1">
      <Button variant="secondary" loading={loading} onClick={handleDelete} aria-label="Delete post">
        <Trash2 className="h-4 w-4" aria-hidden />
        {cancelling ? "Cancel post" : "Delete"}
      </Button>
      {error && (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      )}
    </div>
  );
}
