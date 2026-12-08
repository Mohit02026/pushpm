import type { ServerResponse } from "node:http";
import { randomUUID } from "node:crypto";
import { randomPng } from "./png";
import { listen, readBody, sendJson, sleep, type Listening } from "./util";

export type MysticRequest = { body: Record<string, unknown>; apiKey: string | undefined; at: number };

type Task = { png: Buffer; fail: boolean };

export class FakeFreepik {
  starts: MysticRequest[] = [];
  polls = 0;
  downloads = 0;
  // random: every task gets a new unrelated image. fixed: every task returns `fixedPng`.
  mode: "random" | "fixed" = "random";
  fixedPng: Buffer | null = null;
  // Consumed one per task start: a Buffer forces that image, "fail-start" answers 500,
  // "fail-task" makes the task report FAILED.
  queue: (Buffer | "fail-start" | "fail-task")[] = [];
  startDelayMs = 0;
  private tasks = new Map<string, Task>();
  private images = new Map<string, Buffer>();
  private listener!: Listening;

  get url() {
    return this.listener.url;
  }

  async start() {
    this.listener = await listen(async (req, res) => {
      const raw = await readBody(req);
      const apiKey = req.headers["x-magnific-api-key"] as string | undefined;
      const path = req.url ?? "";
      if (req.method === "GET" && path.startsWith("/img/")) {
        const png = this.images.get(path.slice(5).replace(".png", ""));
        this.downloads++;
        if (!png) return sendJson(res, 404, {});
        res.writeHead(200, { "Content-Type": "image/png", "Content-Length": png.length });
        return res.end(png);
      }
      if (apiKey !== "fake") return sendJson(res, 401, { message: "bad key" });
      if (req.method === "POST" && path === "/v1/ai/mystic") return this.startTask(raw, apiKey, res);
      const poll = /^\/v1\/ai\/mystic\/(.+)$/.exec(path);
      if (req.method === "GET" && poll) {
        this.polls++;
        const task = this.tasks.get(poll[1]);
        if (!task) return sendJson(res, 404, {});
        if (task.fail) return sendJson(res, 200, { data: { task_id: poll[1], status: "FAILED", generated: [] } });
        this.images.set(poll[1], task.png);
        return sendJson(res, 200, {
          data: { task_id: poll[1], status: "COMPLETED", generated: [`${this.url}/img/${poll[1]}.png`] },
        });
      }
      sendJson(res, 404, {});
    });
  }

  private async startTask(raw: Buffer, apiKey: string | undefined, res: ServerResponse) {
    this.starts.push({ body: JSON.parse(raw.toString("utf8")), apiKey, at: Date.now() });
    if (this.startDelayMs) await sleep(this.startDelayMs);
    const next = this.queue.shift();
    if (next === "fail-start") return sendJson(res, 500, { message: "scripted failure" });
    const png = Buffer.isBuffer(next)
      ? next
      : this.mode === "fixed" && this.fixedPng
        ? this.fixedPng
        : await randomPng();
    const id = randomUUID();
    this.tasks.set(id, { png, fail: next === "fail-task" });
    sendJson(res, 200, { data: { task_id: id, status: "CREATED", generated: [] } });
  }

  reset() {
    this.starts = [];
    this.polls = 0;
    this.downloads = 0;
    this.mode = "random";
    this.fixedPng = null;
    this.queue = [];
    this.startDelayMs = 0;
  }

  stop() {
    return this.listener.close();
  }
}
