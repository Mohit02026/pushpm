import { listen, readBody, randomWords, sendJson, sleep, type Listening } from "./util";

export type LlmKind = "art" | "caption" | "other";

export type RecordedLlm = {
  kind: LlmKind;
  model: string;
  system: string;
  user: string;
  apiKey: string | undefined;
  platform: string | null;
  at: number;
};

// json: serialised into the text block. text: sent verbatim (use for garbage). status: HTTP error.
export type Reply = { json?: unknown; text?: string; status?: number; delayMs?: number };
export type Responder = (request: RecordedLlm) => Reply | undefined;

const WORDS_BY_PLATFORM: Record<string, number> = { instagram: 140, facebook: 75, linkedin: 130, twitter: 22 };

export function makeCaption(platform: string, wordCount = WORDS_BY_PLATFORM[platform] ?? 80) {
  const hook = `${randomWords(7).join(" ")}.`;
  const body: string[] = [];
  let used = 7;
  while (used < wordCount) {
    const take = Math.min(8, wordCount - used);
    body.push(`${randomWords(take).join(" ")}.`);
    used += take;
  }
  const half = Math.ceil(body.length / 2);
  const paragraphs = platform === "twitter" ? [hook] : [hook, body.slice(0, half).join(" "), body.slice(half).join(" ")];
  const tags = platform === "twitter" ? ["focus"] : ["focus", "craft", "daily", "people", "steady", "growth", "notes"];
  return { caption: paragraphs.filter(Boolean).join("\n\n"), hashtags: tags };
}

export function makeBrief(overrides: Record<string, unknown> = {}) {
  return {
    family: "A",
    concept: `${randomWords(6).join(" ")} scene`,
    prompt: `${randomWords(30).join(" ")}. Premium editorial photography, photoreal. No text, no logos, no lettering, no hands.`,
    aspect: "1:1",
    title: randomWords(5).join(" "),
    alt_text: `${randomWords(6).join(" ")} on a table`,
    keywords: randomWords(5),
    risk_flags: ["none"],
    ...overrides,
  };
}

const FENCE = "`".repeat(3);

export class FakeAnthropic {
  requests: RecordedLlm[] = [];
  captionQueue: Responder[] = [];
  artQueue: Responder[] = [];
  captionDefault: Responder | null = null;
  artDefault: Responder | null = null;
  delayMs = 0;
  private listener!: Listening;

  get url() {
    return this.listener.url;
  }

  async start() {
    this.listener = await listen(async (req, res) => {
      const raw = await readBody(req);
      if (req.method !== "POST" || req.url !== "/v1/messages") return sendJson(res, 404, { error: "not found" });
      const body = JSON.parse(raw.toString("utf8"));
      const system = String(body.system ?? "");
      const user = String(body.messages?.[0]?.content ?? "");
      const kind: LlmKind = system.startsWith("You write social media captions")
        ? "caption"
        : system.startsWith("You are the art director")
          ? "art"
          : "other";
      const recorded: RecordedLlm = {
        kind,
        model: String(body.model),
        system,
        user,
        apiKey: req.headers["x-api-key"] as string | undefined,
        platform: /^Platform: (\w+)/.exec(user)?.[1] ?? null,
        at: Date.now(),
      };
      this.requests.push(recorded);
      if (recorded.apiKey !== "fake") return sendJson(res, 401, { error: { message: "invalid x-api-key" } });
      const reply = this.reply(recorded);
      const delay = reply.delayMs ?? this.delayMs;
      if (delay) await sleep(delay);
      if (reply.status) return sendJson(res, reply.status, { error: { message: "scripted failure" } });
      const text =
        reply.text ?? (kind === "art" ? `Here is the brief:\n${FENCE}json\n${JSON.stringify(reply.json)}\n${FENCE}` : JSON.stringify(reply.json));
      sendJson(res, 200, {
        id: "msg_fake",
        type: "message",
        role: "assistant",
        model: recorded.model,
        content: [{ type: "text", text }],
        stop_reason: "end_turn",
        usage: { input_tokens: 1, output_tokens: 1 },
      });
    });
  }

  private reply(request: RecordedLlm): Reply {
    const queue = request.kind === "art" ? this.artQueue : this.captionQueue;
    const fallback = request.kind === "art" ? this.artDefault : this.captionDefault;
    const scripted = queue.shift()?.(request) ?? fallback?.(request);
    if (scripted) return scripted;
    if (request.kind === "art") return { json: makeBrief() };
    if (request.kind === "caption") return { json: makeCaption(request.platform ?? "facebook") };
    return { status: 400 };
  }

  count(kind?: LlmKind) {
    return kind ? this.requests.filter((r) => r.kind === kind).length : this.requests.length;
  }

  of(kind: LlmKind) {
    return this.requests.filter((r) => r.kind === kind);
  }

  reset() {
    this.requests = [];
    this.captionQueue = [];
    this.artQueue = [];
    this.captionDefault = null;
    this.artDefault = null;
    this.delayMs = 0;
  }

  stop() {
    return this.listener.close();
  }
}
