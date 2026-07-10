import { prisma } from "@/lib/prisma";
import { resolvePersonaFromRequest } from "@/lib/openApiAuth";
import { openApiSuccess, openApiError } from "@/lib/openApiResponse";

export async function GET(request: Request) {
  const personaId = await resolvePersonaFromRequest(request);
  if (!personaId) return openApiError("Invalid or missing API key", 401);

  const url = new URL(request.url);
  const platform = url.searchParams.get("platform");
  const limit = Number(url.searchParams.get("limit")) || 20;

  const posts = await prisma.socialPost.findMany({
    where: { personaId, ...(platform ? { platform } : {}) },
    orderBy: { createdAt: "desc" },
    take: limit,
  });

  return openApiSuccess(posts, { limit, platform: platform ?? undefined });
}
