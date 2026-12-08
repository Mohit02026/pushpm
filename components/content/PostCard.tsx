import Link from "next/link";
import type { SocialPost } from "@/app/generated/prisma";
import { StatusPill } from "@/components/ui/StatusPill";
import { utcToLocal } from "@/services/social-posts/time";
import { AttachMedia } from "./AttachMedia";
import { DeletePostButton } from "./DeletePostButton";
import { EditPostForm } from "./EditPostForm";
import { PublishButton } from "./PublishButton";
import { SchedulePicker } from "./SchedulePicker";

type MediaOption = { id: string; url: string; label: string };

type Props = {
  personaId: string;
  post: SocialPost;
  timezone: string;
  mediaOptions: MediaOption[];
  connected: boolean;
  viaGhl: boolean;
};

const IMAGE_PLATFORMS = ["instagram", "facebook", "linkedin"];

function formatInZone(date: Date, timeZone: string) {
  return date.toLocaleString("en-GB", { timeZone, dateStyle: "medium", timeStyle: "short" });
}

function PendingActions({ personaId, post, timezone, connected, viaGhl }: Omit<Props, "mediaOptions">) {
  if (!connected) {
    return (
      <Link
        href={`/dashboard/persona/${personaId}/social-connections`}
        className="inline-flex min-h-10 items-center text-sm font-medium text-primary hover:underline"
      >
        Connect {post.platform} to post
      </Link>
    );
  }
  return (
    <div className="flex flex-col gap-3">
      <SchedulePicker personaId={personaId} postId={post.id} timezone={timezone} mode="schedule" />
      <PublishButton personaId={personaId} postId={post.id} delayed={viaGhl} />
    </div>
  );
}

function ScheduledInfo({ personaId, post, timezone, connected }: Pick<Props, "personaId" | "post" | "timezone" | "connected">) {
  if (!post.scheduledFor) return null;
  return (
    <div className="flex flex-col gap-2">
      <p className="text-sm text-text-secondary">
        Goes out at {formatInZone(post.scheduledFor, timezone)} ({timezone}). Cancel to stop it.
      </p>
      {connected && (
        <SchedulePicker
          personaId={personaId}
          postId={post.id}
          timezone={timezone}
          mode="reschedule"
          initial={utcToLocal(post.scheduledFor, timezone)}
        />
      )}
    </div>
  );
}

export function PostCard(props: Props) {
  const { personaId, post, timezone, mediaOptions, connected, viaGhl } = props;
  const pending = post.status === "pending";

  return (
    <div className="flex flex-col gap-3 min-w-0 rounded-lg border border-surface-border bg-surface p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="rounded-full bg-primary/15 px-2 py-0.5 text-xs font-medium capitalize text-text-primary">
          {post.platform}
        </span>
        <StatusPill status={post.status} />
      </div>
      <p className="break-words font-semibold text-text-primary">{post.hook}</p>
      <p className="whitespace-pre-line break-words text-sm text-text-secondary">{post.body}</p>
      <div className="flex flex-wrap gap-1.5">
        {(post.hashtags as string[]).map((tag) => (
          <span key={tag} className="break-all text-xs text-primary">
            #{tag}
          </span>
        ))}
      </div>
      {pending && (
        <EditPostForm
          personaId={personaId}
          postId={post.id}
          hook={post.hook}
          body={post.body}
          hashtags={post.hashtags as string[]}
        />
      )}
      {pending && IMAGE_PLATFORMS.includes(post.platform) && (
        <AttachMedia
          personaId={personaId}
          postId={post.id}
          currentUrl={post.mediaUrl}
          options={mediaOptions}
          required={post.platform === "instagram"}
        />
      )}
      {post.status === "published" && post.permalink && (
        <a
          href={post.permalink}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex min-h-10 items-center text-sm font-medium text-primary hover:underline"
        >
          View post
        </a>
      )}
      {post.status === "scheduled" && (
        <ScheduledInfo personaId={personaId} post={post} timezone={timezone} connected={connected} />
      )}
      {pending && <PendingActions {...props} />}
      <DeletePostButton
        personaId={personaId}
        postId={post.id}
        platform={post.platform}
        status={post.status}
        viaGhl={viaGhl}
      />
    </div>
  );
}
