import { prisma } from "@/lib/prisma";
import { resolvePersonaFromRequest } from "@/lib/openApiAuth";
import { openApiSuccess, openApiError } from "@/lib/openApiResponse";

export async function GET(request: Request) {
  const personaId = await resolvePersonaFromRequest(request);
  if (!personaId) return openApiError("Invalid or missing API key", 401);

  const limit = Number(new URL(request.url).searchParams.get("limit")) || 20;
  const assets = await prisma.mediaAsset.findMany({
    where: { personaId },
    orderBy: { createdAt: "desc" },
    take: limit,
  });

  return openApiSuccess(assets, { limit });
}
