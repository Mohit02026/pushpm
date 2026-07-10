import { resolvePersonaFromKey } from "@/services/api-keys";

export async function resolvePersonaFromRequest(request: Request) {
  const authHeader = request.headers.get("authorization") ?? "";
  const [scheme, token] = authHeader.split(" ");

  if (scheme !== "Bearer" || !token) return null;
  return resolvePersonaFromKey(token);
}
