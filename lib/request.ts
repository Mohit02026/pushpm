export class BadRequestError extends Error {}

// Every JSON route reads its body through here, so a wrong content type or broken JSON is a 400 with a
// generic message instead of a 500 or a silently accepted form post.
export async function readJsonBody(request: Request, options: { allowEmpty?: boolean } = {}): Promise<unknown> {
  const type = (request.headers.get("content-type") ?? "").toLowerCase();
  const text = await request.text().catch(() => "");
  if (options.allowEmpty && text.trim() === "") return {};
  if (!type.startsWith("application/json")) throw new BadRequestError("Expected a JSON body");
  try {
    return JSON.parse(text);
  } catch {
    throw new BadRequestError("Invalid JSON");
  }
}

// multipart/form-data parsing failures (wrong content type, truncated body) become a 400 too.
export async function readFormBody(request: Request): Promise<FormData> {
  try {
    return await request.formData();
  } catch {
    throw new BadRequestError("Expected a form upload");
  }
}
