import { prisma } from "@/lib/prisma";
import { resolvePersonaFromRequest } from "@/lib/openApiAuth";
import { parseLimit } from "@/lib/openApiLimit";
import { openApiSuccess, openApiError } from "@/lib/openApiResponse";

export async function GET(request: Request) {
  const personaId = await resolvePersonaFromRequest(request);
  if (!personaId) return openApiError("Invalid or missing API key", 401);

  const limit = parseLimit(new URL(request.url).searchParams);
  if (limit === null) return openApiError("limit must be a positive integer", 400);
  const assets = await prisma.mediaAsset.findMany({
    where: { personaId },
    orderBy: { createdAt: "desc" },
    take: limit,
  });

  return openApiSuccess(assets, { limit });
}
