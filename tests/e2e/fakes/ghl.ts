import { randomUUID } from "node:crypto";
import type { ServerResponse } from "node:http";
import { listen, readBody, sendJson, sleep, type Listening } from "./util";

export type RemotePost = {
  _id: string;
  createdAt: string;
  scheduleDate: string | null;
  summary: string;
  accountIds: string[];
  status: string;
  deleted: boolean;
  publishedAt: string | null;
  media: unknown;
  userId?: string;
  parentPostId?: string;
  previewLink?: string;
};

export type GhlKind = "accounts" | "users" | "create" | "get" | "delete" | "list" | "upload" | "file" | "other";

export type GhlRequest = {
  kind: GhlKind;
  method: string;
  path: string;
  loc: string | null;
  body: Record<string, unknown> | null;
  authorization: string | undefined;
  version: string | undefined;
  at: number;
};

type Upload = { id: string; filename: string; mimeType: string; data: Buffer };

// Scriptable behaviour; reset between tests.
export type GhlScript = {
  outage: boolean;
  // One status per upcoming create call, consumed in order (0 = succeed).
  createFailures: number[];
  createDelayMs: number;
  // The post is stored but the response is withheld this long (models a client-side timeout).
  createStoreThenDelayMs: number;
  createNoId: boolean;
  // DELETE answers "Deleted Post" without doing anything, like the real API sometimes does.
  deleteNoop: boolean;
  listStatus: number;
};

const defaults = (): GhlScript => ({
  outage: false,
  createFailures: [],
  createDelayMs: 0,
  createStoreThenDelayMs: 0,
  createNoId: false,
  deleteNoop: false,
  listStatus: 0,
});

export class FakeGhl {
  requests: GhlRequest[] = [];
  script: GhlScript = defaults();
  private posts = new Map<string, Map<string, RemotePost>>();
  private uploads = new Map<string, Upload>();
  private counter = 0;
  private listener!: Listening;

  get url() {
    return this.listener.url;
  }

  accountId(loc: string, platform: "facebook" | "instagram" | "linkedin") {
    return `${loc}_${platform.slice(0, 2)}`;
  }

  async start() {
    this.listener = await listen(async (req, res) => {
      const raw = await readBody(req);
      const path = req.url ?? "";
      const contentType = String(req.headers["content-type"] ?? "");
      const json = raw.length && contentType.includes("json") ? JSON.parse(raw.toString("utf8")) : null;
      const loc = /^\/social-media-posting\/([^/]+)/.exec(path)?.[1] ?? null;
      const record: GhlRequest = {
        kind: "other",
        method: req.method ?? "GET",
        path,
        loc: loc ? decodeURIComponent(loc) : null,
        body: json,
        authorization: req.headers.authorization,
        version: req.headers.version as string | undefined,
        at: Date.now(),
      };
      this.requests.push(record);
      await this.route(record, raw, contentType, res);
    });
  }

  private async route(record: GhlRequest, raw: Buffer, contentType: string, res: ServerResponse) {
    const { method, path } = record;
    if (method === "GET" && path.startsWith("/files/")) {
      record.kind = "file";
      const upload = this.uploads.get(path.split("/")[2]);
      if (!upload) return sendJson(res, 404, {});
      res.writeHead(200, { "Content-Type": upload.mimeType, "Content-Length": upload.data.length });
      return res.end(upload.data);
    }
    if (this.script.outage) return sendJson(res, 503, { message: "service unavailable" });
    if (!record.authorization?.startsWith("Bearer good-")) return sendJson(res, 401, { message: "Invalid token" });

    if (method === "POST" && path === "/medias/upload-file") {
      record.kind = "upload";
      return this.upload(raw, contentType, res);
    }
    if (method === "GET" && path.startsWith("/users/")) {
      record.kind = "users";
      return sendJson(res, 200, { users: [{ id: "user_admin", roles: { role: "admin" } }] });
    }
    const loc = record.loc;
    if (!loc) return sendJson(res, 404, {});
    const sub = path.replace(/^\/social-media-posting\/[^/]+/, "");
    if (method === "GET" && sub === "/accounts") {
      record.kind = "accounts";
      return sendJson(res, 200, { results: { accounts: this.accountsFor(loc) } });
    }
    if (method === "POST" && sub === "/posts") {
      record.kind = "create";
      return this.create(record, loc, res);
    }
    if (method === "POST" && sub === "/posts/list") {
      record.kind = "list";
      if (this.script.listStatus) return sendJson(res, this.script.listStatus, { message: "scripted" });
      return sendJson(res, 201, { results: { posts: [...this.locPosts(loc).values()] } });
    }
    const one = /^\/posts\/(.+)$/.exec(sub);
    const post = one ? this.locPosts(loc).get(decodeURIComponent(one[1])) : undefined;
    if (one && method === "GET") {
      record.kind = "get";
      return post ? sendJson(res, 200, { results: { post } }) : sendJson(res, 404, { message: "Post not found" });
    }
    if (one && method === "DELETE") {
      record.kind = "delete";
      if (!post) return sendJson(res, 404, { message: "Post not found" });
      if (!this.script.deleteNoop && post.status !== "published") post.deleted = true;
      return sendJson(res, 200, { success: true, message: "Deleted Post" });
    }
    sendJson(res, 404, {});
  }

  private accountsFor(loc: string) {
    return [
      { id: this.accountId(loc, "facebook"), name: "FB Page", platform: "facebook", type: "page", isExpired: false, active: true },
      { id: this.accountId(loc, "instagram"), name: "ig_account", platform: "instagram", type: "profile", isExpired: false, active: true },
      { id: this.accountId(loc, "linkedin"), name: "LI Company", platform: "linkedin", type: "page", isExpired: false, active: true },
    ];
  }

  private locPosts(loc: string) {
    let map = this.posts.get(loc);
    if (!map) this.posts.set(loc, (map = new Map()));
    return map;
  }

  private async create(record: GhlRequest, loc: string, res: ServerResponse) {
    const body = record.body ?? {};
    const failure = this.script.createFailures.shift() ?? 0;
    if (this.script.createDelayMs) await sleep(this.script.createDelayMs);
    if (failure) return sendJson(res, failure, { message: "scripted failure" });
    if (!Array.isArray(body.accountIds) || typeof body.summary !== "string" || !Array.isArray(body.media)) {
      return sendJson(res, 422, { message: ["summary, accountIds and media are required"] });
    }
    const id = `post_${++this.counter}_${randomUUID().slice(0, 6)}`;
    this.locPosts(loc).set(id, {
      _id: id,
      createdAt: new Date().toISOString(),
      scheduleDate: (body.scheduleDate as string | undefined) ?? null,
      summary: body.summary,
      accountIds: body.accountIds as string[],
      status: String(body.status ?? "published"),
      deleted: false,
      publishedAt: null,
      media: body.media,
      userId: body.userId as string | undefined,
    });
    if (this.script.createStoreThenDelayMs) await sleep(this.script.createStoreThenDelayMs);
    sendJson(res, 201, this.script.createNoId ? { success: true, results: {} } : { success: true, results: { post: { _id: id } } });
  }

  private upload(raw: Buffer, contentType: string, res: ServerResponse) {
    const boundary = /boundary=(.+)$/.exec(contentType)?.[1];
    if (!boundary) return sendJson(res, 400, { message: "multipart required" });
    const text = raw.toString("latin1");
    const filenameAt = text.indexOf('filename="');
    const filename = text.slice(filenameAt + 10, text.indexOf('"', filenameAt + 10));
    const mimeType = /Content-Type: (\S+)/.exec(text.slice(filenameAt))?.[1] ?? "application/octet-stream";
    const start = text.indexOf("\r\n\r\n", filenameAt) + 4;
    const end = text.lastIndexOf(`\r\n--${boundary}`);
    const id = randomUUID().slice(0, 8);
    this.uploads.set(id, { id, filename, mimeType, data: raw.subarray(start, end) });
    sendJson(res, 201, { fileId: id, url: `${this.url}/files/${id}/${filename}` });
  }

  hostImage(data: Buffer, filename = "seed.png", mimeType = "image/png") {
    const id = randomUUID().slice(0, 8);
    this.uploads.set(id, { id, filename, mimeType, data });
    return `${this.url}/files/${id}/${filename}`;
  }

  uploadedImage(url: string) {
    return this.uploads.get(url.split("/")[4])?.data ?? null;
  }

  seedRemote(loc: string, input: { summary: string; accountId: string; scheduleDate: Date; mediaUrl?: string }) {
    const id = `ext_${++this.counter}_${randomUUID().slice(0, 6)}`;
    this.locPosts(loc).set(id, {
      _id: id,
      createdAt: new Date().toISOString(),
      scheduleDate: input.scheduleDate.toISOString(),
      summary: input.summary,
      accountIds: [input.accountId],
      status: "scheduled",
      parentPostId: randomUUID(),
      deleted: false,
      publishedAt: null,
      media: input.mediaUrl ? [{ url: input.mediaUrl, type: "image/png" }] : [],
    });
    return id;
  }

  post(loc: string, id: string) {
    return this.locPosts(loc).get(id);
  }

  // Posts still queued: what the real scheduler would send.
  live(loc: string) {
    return [...this.locPosts(loc).values()].filter((p) => p.status === "scheduled" && !p.deleted);
  }

  // GoHighLevel keeps the original as deleted and records the sent post as a child.
  sendNow(loc: string, id: string, outcome: "published" | "failed" = "published") {
    const original = this.locPosts(loc).get(id);
    if (!original) throw new Error(`no remote post ${id}`);
    original.deleted = true;
    this.locPosts(loc).set(`${id}_sent`, {
      ...original,
      _id: `${id}_sent`,
      parentPostId: id,
      deleted: false,
      status: outcome,
      publishedAt: outcome === "published" ? new Date().toISOString() : null,
      previewLink: outcome === "published" ? `https://social.example/p/${id}` : undefined,
    });
  }

  of(kind: GhlKind, loc?: string) {
    return this.requests.filter((r) => r.kind === kind && (!loc || r.loc === loc));
  }

  reset() {
    this.requests = [];
    this.script = defaults();
  }

  stop() {
    return this.listener.close();
  }
}
