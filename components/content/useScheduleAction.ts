"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";

type Body = Record<string, unknown>;

// A "similar" block (code 409) keeps the message and offers a retry with allowSimilar; a
// "duplicate" block only shows the message.
export function useScheduleAction(url: string) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [canOverride, setCanOverride] = useState(false);
  const lastBody = useRef<Body>({});

  async function run(body: Body) {
    lastBody.current = body;
    setError(null);
    setCanOverride(false);
    setLoading(true);
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }).catch(() => null);
    setLoading(false);

    if (res?.ok) {
      router.refresh();
      return true;
    }
    const failure = await res?.json().catch(() => null);
    setError(failure?.error ?? "Something went wrong");
    setCanOverride(res?.status === 409 && failure?.code === "similar");
    // A failed reschedule can leave the post pending, so the page is refreshed to show it.
    if (res) router.refresh();
    return false;
  }

  const postAnyway = () => run({ ...lastBody.current, allowSimilar: true });
  return { loading, error, canOverride, run, postAnyway };
}
