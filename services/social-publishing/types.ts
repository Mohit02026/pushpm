import type { SocialConnection, SocialPost } from "@/app/generated/prisma";

export class PublishError extends Error {}
// The post itself can't be published as-is (e.g. missing image); the user can fix it.
export class PublishBlockedError extends PublishError {}
// A duplicate-content block; "similar" can be overridden by a person, "duplicate" cannot.
export class PublishRepeatError extends PublishBlockedError {
  constructor(
    message: string,
    readonly severity: "similar" | "duplicate"
  ) {
    super(message);
  }
}

export type PublishRequest = {
  personaId: string;
  post: Pick<SocialPost, "platform" | "hook" | "body" | "hashtags" | "mediaUrl">;
  connection: SocialConnection;
  scheduledFor?: Date;
  allowSimilar?: boolean;
};

// scheduledFor is set when the platform will publish later; null means it is already live.
export type PublishResult = { externalPostId: string | null; scheduledFor: Date | null };

export function composePostText(post: PublishRequest["post"]) {
  const tags = Array.isArray(post.hashtags)
    ? post.hashtags.filter((tag): tag is string => typeof tag === "string")
    : [];
  const hashtagLine = tags.map((tag) => `#${tag.replace(/^#/, "")}`).join(" ");
  return [post.hook, post.body, hashtagLine].filter(Boolean).join("\n\n");
}
