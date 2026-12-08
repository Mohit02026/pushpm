// Responses are parsed loosely on purpose: tests assert on the shape they expect.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type Loose = any;

export class ApiResponse {
  constructor(
    readonly status: number,
    readonly headers: Headers,
    readonly text: string,
    readonly bytes: Buffer
  ) {}

  json(): Loose {
    return JSON.parse(this.text);
  }

  get location() {
    return this.headers.get("location");
  }
}

type RequestOptions = {
  json?: unknown;
  form?: FormData;
  body?: string | Buffer;
  headers?: Record<string, string>;
  cookie?: boolean;
};

export class Client {
  private jar = new Map<string, string>();

  constructor(readonly base: string) {}

  setCookie(name: string, value: string) {
    this.jar.set(name, value);
  }

  clearCookies() {
    this.jar.clear();
  }

  private absorb(response: Response) {
    for (const line of response.headers.getSetCookie()) {
      const [pair, ...attrs] = line.split(";").map((part) => part.trim());
      const eq = pair.indexOf("=");
      const name = pair.slice(0, eq);
      const value = pair.slice(eq + 1);
      const expired = attrs.some((a) => /^max-age=0$/i.test(a)) || attrs.some((a) => /^expires=/i.test(a) && Date.parse(a.slice(8)) < Date.now());
      if (expired || value === "") this.jar.delete(name);
      else this.jar.set(name, value);
    }
  }

  // Absolute paths only; the raw string is sent as given so encoded traversal attempts survive.
  async request(method: string, path: string, options: RequestOptions = {}): Promise<ApiResponse> {
    const headers: Record<string, string> = { ...(options.headers ?? {}) };
    if (options.cookie !== false && this.jar.size) {
      headers.cookie = [...this.jar].map(([k, v]) => `${k}=${v}`).join("; ");
    }
    let body: string | Buffer | FormData | undefined = options.body;
    if (options.json !== undefined) {
      body = JSON.stringify(options.json);
      headers["content-type"] ??= "application/json";
    }
    if (options.form) body = options.form;
    const response = await fetch(this.base + path, {
      method,
      headers,
      body: body as BodyInit | undefined,
      redirect: "manual",
    });
    this.absorb(response);
    const bytes = Buffer.from(await response.arrayBuffer());
    return new ApiResponse(response.status, response.headers, bytes.toString("utf8"), bytes);
  }

  get(path: string, options?: RequestOptions) {
    return this.request("GET", path, options);
  }
  post(path: string, json?: unknown, options?: RequestOptions) {
    return this.request("POST", path, { ...options, ...(json === undefined ? {} : { json }) });
  }
  put(path: string, json?: unknown, options?: RequestOptions) {
    return this.request("PUT", path, { ...options, ...(json === undefined ? {} : { json }) });
  }
  patch(path: string, json?: unknown, options?: RequestOptions) {
    return this.request("PATCH", path, { ...options, ...(json === undefined ? {} : { json }) });
  }
  del(path: string, json?: unknown, options?: RequestOptions) {
    return this.request("DELETE", path, { ...options, ...(json === undefined ? {} : { json }) });
  }
  postForm(path: string, form: FormData, method = "POST") {
    return this.request(method, path, { form });
  }
}

export function imageForm(data: Buffer, filename: string, type: string, fields: Record<string, string> = {}) {
  const form = new FormData();
  form.append("file", new Blob([new Uint8Array(data)], { type }), filename);
  for (const [key, value] of Object.entries(fields)) form.append(key, value);
  return form;
}
