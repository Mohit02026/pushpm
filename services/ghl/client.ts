import { z } from "zod";

const DEFAULT_BASE_URL = "https://services.leadconnectorhq.com";
const API_VERSION = "2023-02-21";
const TIMEOUT_MS = 15_000;
const UPLOAD_TIMEOUT_MS = 60_000;

export class GhlApiError extends Error {
  constructor(
    message: string,
    readonly status: number
  ) {
    super(message);
  }
}

export type GhlCredentials = { locationId: string; token: string };

const accountsResponseSchema = z.object({
  results: z.object({
    accounts: z.array(
      z.object({
        id: z.string(),
        name: z.string(),
        platform: z.string(),
        type: z.string().optional(),
        isExpired: z.boolean().optional(),
        active: z.boolean().optional(),
      })
    ),
  }),
});

const idSchema = z.object({ _id: z.string().optional(), id: z.string().optional() }).passthrough();

// The id has been seen under results.post; other spots are accepted so a response change
// degrades into the list-based lookup instead of losing track of the post.
const createPostResponseSchema = z
  .object({
    results: z
      .object({ post: idSchema.optional(), _id: z.string().optional(), postId: z.string().optional() })
      .passthrough()
      .optional(),
  })
  .passthrough()
  .optional();

const postStateSchema = z.object({
  results: z
    .object({
      post: z
        .object({
          status: z.string(),
          deleted: z.boolean().nullish(),
          publishedAt: z.string().nullish(),
        })
        .passthrough(),
    })
    .passthrough(),
});

const postListSchema = z.object({
  results: z
    .object({
      posts: z.array(
        z
          .object({
            _id: z.string(),
            summary: z.string().optional(),
            deleted: z.boolean().nullish(),
            accountIds: z.array(z.string()).optional(),
            scheduleDate: z.string().nullish(),
            createdAt: z.string().nullish(),
            parentPostId: z.string().nullish(),
            status: z.string().nullish(),
            publishedAt: z.string().nullish(),
            previewLink: z.string().nullish(),
            media: z.unknown().optional(),
          })
          .passthrough()
      ),
    })
    .passthrough(),
});

export type GhlAccount = z.infer<typeof accountsResponseSchema>["results"]["accounts"][number];

export type CreatePostInput = {
  accountIds: string[];
  summary: string;
  userId?: string;
  media?: { url: string; type: string; altText?: string }[];
  scheduleDate?: Date;
};

function describeFailure(status: number) {
  if (status === 401 || status === 403) return "GoHighLevel rejected the token or its permissions";
  if (status === 404) return "GoHighLevel location not found";
  return `GoHighLevel request failed (${status})`;
}

async function ghlFetch(token: string, path: string, init: RequestInit = {}, version = API_VERSION) {
  const baseUrl = process.env.GHL_API_BASE_URL || DEFAULT_BASE_URL;
  let response: Response;
  try {
    response = await fetch(`${baseUrl}${path}`, {
      ...init,
      headers: {
        Authorization: `Bearer ${token}`,
        Version: version,
        "Content-Type": "application/json",
      },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch {
    throw new GhlApiError("Could not reach GoHighLevel", 0);
  }

  if (!response.ok) {
    throw new GhlApiError(await describeResponse(response), response.status);
  }
  return response.json().catch(() => null);
}

// Validation failures (422) carry a useful message and no secrets, so surface it.
async function describeResponse(response: Response) {
  if (response.status !== 422) return describeFailure(response.status);
  const body = await response.json().catch(() => null);
  const message = Array.isArray(body?.message) ? body.message.join("; ") : body?.message;
  return typeof message === "string"
    ? `GoHighLevel rejected the post: ${message.slice(0, 200)}`
    : describeFailure(response.status);
}

function ghlRequest(creds: GhlCredentials, path: string, init: RequestInit = {}) {
  return ghlFetch(creds.token, `/social-media-posting/${encodeURIComponent(creds.locationId)}${path}`, init);
}

const usersResponseSchema = z.object({
  users: z.array(
    z.object({
      id: z.string(),
      roles: z.object({ role: z.string().optional() }).optional(),
    })
  ),
});

// Needs the users.readonly scope. Picks an admin when there is one, since any user
// of the sub-account is accepted as the post creator.
export async function findUserId(creds: GhlCredentials): Promise<string | null> {
  const data = await ghlFetch(
    creds.token,
    `/users/?locationId=${encodeURIComponent(creds.locationId)}`,
    {},
    "2021-07-28"
  );
  const parsed = usersResponseSchema.safeParse(data);
  if (!parsed.success) return null;
  const users = parsed.data.users;
  return (users.find((user) => user.roles?.role === "admin") ?? users[0])?.id ?? null;
}

export async function listAccounts(creds: GhlCredentials): Promise<GhlAccount[]> {
  const parsed = accountsResponseSchema.safeParse(await ghlRequest(creds, "/accounts"));
  if (!parsed.success) {
    throw new GhlApiError("Unexpected response from GoHighLevel", 502);
  }
  return parsed.data.results.accounts;
}

// A 404 means the post is already gone in GoHighLevel, which is the state we want.
export async function deletePost(creds: GhlCredentials, externalPostId: string) {
  try {
    await ghlRequest(creds, `/posts/${encodeURIComponent(externalPostId)}`, { method: "DELETE" });
  } catch (err) {
    if (err instanceof GhlApiError && err.status === 404) return;
    throw err;
  }
}

export async function createPost(creds: GhlCredentials, input: CreatePostInput) {
  const body = {
    type: "post",
    accountIds: input.accountIds,
    summary: input.summary,
    ...(input.userId ? { userId: input.userId } : {}),
    // GoHighLevel rejects the request when media is missing, even for text-only posts.
    media: input.media ?? [],
    ...(input.scheduleDate ? { status: "scheduled", scheduleDate: input.scheduleDate.toISOString() } : {}),
  };
  const data = createPostResponseSchema.parse(
    await ghlRequest(creds, "/posts", { method: "POST", body: JSON.stringify(body) })
  );
  const results = data?.results;
  return { externalPostId: results?.post?._id ?? results?.post?.id ?? results?._id ?? results?.postId ?? null };
}

export type GhlPostState = { status: string; deleted: boolean; publishedAt: Date | null };

export async function getPost(creds: GhlCredentials, externalPostId: string): Promise<GhlPostState> {
  const parsed = postStateSchema.safeParse(await ghlRequest(creds, `/posts/${encodeURIComponent(externalPostId)}`));
  if (!parsed.success) throw new GhlApiError("Unexpected response from GoHighLevel", 502);
  const post = parsed.data.results.post;
  return {
    status: post.status,
    deleted: post.deleted === true,
    publishedAt: post.publishedAt ? new Date(post.publishedAt) : null,
  };
}

export type PostLookup = { summary: string; accountId: string; scheduledFor: Date; knownIds: Set<string> };

const SCHEDULE_MATCH_WINDOW_MS = 60 * 1000;

// Fallback when the create response carried no id: find our post among recent ones by text,
// account and scheduled time, skipping posts we already track, newest first.
export async function findPostId(creds: GhlCredentials, lookup: PostLookup) {
  const body = {
    type: "all",
    skip: "0",
    limit: "20",
    fromDate: new Date(Date.now() - 60 * 60 * 1000).toISOString(),
    toDate: new Date(Date.now() + 90 * 24 * 60 * 60 * 1000).toISOString(),
    includeUsers: "false",
  };
  const parsed = postListSchema.safeParse(
    await ghlRequest(creds, "/posts/list", { method: "POST", body: JSON.stringify(body) })
  );
  if (!parsed.success) return null;

  const matches = parsed.data.results.posts.filter((post) => {
    const scheduledAt = post.scheduleDate ? new Date(post.scheduleDate).getTime() : null;
    return (
      !post.deleted &&
      !lookup.knownIds.has(post._id) &&
      post.summary === lookup.summary &&
      post.accountIds?.includes(lookup.accountId) &&
      (scheduledAt === null || Math.abs(scheduledAt - lookup.scheduledFor.getTime()) <= SCHEDULE_MATCH_WINDOW_MS)
    );
  });
  matches.sort((a, b) => (b.createdAt ?? "").localeCompare(a.createdAt ?? ""));
  return matches[0]?._id ?? null;
}

const uploadResponseSchema = z.object({ url: z.string().url() });

// Needs the medias.write scope. The file is hosted by GoHighLevel, so posts never depend on
// our own server being publicly reachable. The sub-account is implied by the token.
export async function uploadMedia(
  creds: GhlCredentials,
  file: { data: Buffer; filename: string; mimeType: string }
) {
  const form = new FormData();
  form.append("file", new Blob([new Uint8Array(file.data)], { type: file.mimeType }), file.filename);
  form.append("name", file.filename);
  form.append("hosted", "false");

  const baseUrl = process.env.GHL_API_BASE_URL || DEFAULT_BASE_URL;
  let response: Response;
  try {
    response = await fetch(`${baseUrl}/medias/upload-file`, {
      method: "POST",
      headers: { Authorization: `Bearer ${creds.token}`, Version: "2021-07-28" },
      body: form,
      signal: AbortSignal.timeout(UPLOAD_TIMEOUT_MS),
    });
  } catch {
    throw new GhlApiError("Could not reach GoHighLevel", 0);
  }
  if (!response.ok) throw new GhlApiError(await describeResponse(response), response.status);

  const parsed = uploadResponseSchema.safeParse(await response.json().catch(() => null));
  if (!parsed.success) throw new GhlApiError("Unexpected response from GoHighLevel", 502);
  return parsed.data.url;
}

export type PublishedChild = { id: string; status: string; permalink: string | null; publishedAt: Date | null };

// When a scheduled post is due, GoHighLevel leaves the original record as "scheduled" and
// creates a separate record for what was actually sent, linked through parentPostId.
export async function findChildPost(creds: GhlCredentials, parentPostId: string): Promise<PublishedChild | null> {
  const body = {
    type: "all",
    skip: "0",
    limit: "50",
    fromDate: new Date(Date.now() - 14 * 24 * 60 * 60 * 1000).toISOString(),
    toDate: new Date(Date.now() + 90 * 24 * 60 * 60 * 1000).toISOString(),
    includeUsers: "false",
  };
  const parsed = postListSchema.safeParse(
    await ghlRequest(creds, "/posts/list", { method: "POST", body: JSON.stringify(body) })
  );
  if (!parsed.success) return null;

  const child = parsed.data.results.posts.find((post) => post.parentPostId === parentPostId && !post.deleted);
  if (!child) return null;
  return {
    id: child._id,
    status: child.status ?? "unknown",
    permalink: child.previewLink ?? null,
    publishedAt: child.publishedAt ? new Date(child.publishedAt) : null,
  };
}

export type ScheduledGhlPost = {
  id: string;
  summary: string;
  accountIds: string[];
  scheduledFor: Date;
  mediaUrls: string[];
};

function mediaUrlsOf(media: unknown): string[] {
  if (!Array.isArray(media)) return [];
  return media.flatMap((item) => {
    const url = item && typeof item === "object" ? (item as { url?: unknown }).url : null;
    return typeof url === "string" && url ? [url] : [];
  });
}

// Posts still waiting to go out. Queued posts from the GoHighLevel composer carry a parentPostId too
// (it only groups them), so the status decides: a sent copy is "published", never "scheduled".
export async function listScheduledPosts(creds: GhlCredentials): Promise<ScheduledGhlPost[]> {
  const body = {
    type: "all",
    skip: "0",
    limit: "100",
    fromDate: new Date().toISOString(),
    toDate: new Date(Date.now() + 90 * 24 * 60 * 60 * 1000).toISOString(),
    includeUsers: "false",
  };
  const parsed = postListSchema.safeParse(
    await ghlRequest(creds, "/posts/list", { method: "POST", body: JSON.stringify(body) })
  );
  if (!parsed.success) throw new GhlApiError("Unexpected response from GoHighLevel", 502);

  return parsed.data.results.posts.flatMap((post) => {
    const scheduledFor = post.scheduleDate ? new Date(post.scheduleDate) : null;
    const queued = post.status === "scheduled" && !post.deleted;
    if (!queued || !scheduledFor || Number.isNaN(scheduledFor.getTime())) return [];
    return [
      {
        id: post._id,
        summary: post.summary ?? "",
        accountIds: post.accountIds ?? [],
        scheduledFor,
        mediaUrls: mediaUrlsOf(post.media),
      },
    ];
  });
}
