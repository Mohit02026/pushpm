import { prisma } from "@/lib/prisma";
import { resolvePersonaFromRequest } from "@/lib/openApiAuth";
import { openApiSuccess, openApiError } from "@/lib/openApiResponse";

export async function GET(request: Request) {
  const personaId = await resolvePersonaFromRequest(request);
  if (!personaId) return openApiError("Invalid or missing API key", 401);

  const url = new URL(request.url);
  const date = url.searchParams.get("date");
  const limit = Number(url.searchParams.get("limit")) || 20;

  let dateFilter = {};
  if (date) {
    const start = new Date(`${date}T00:00:00.000Z`);
    const end = new Date(`${date}T23:59:59.999Z`);
    dateFilter = { generatedAt: { gte: start, lte: end } };
  }

  const editions = await prisma.newsEdition.findMany({
    where: { personaId, ...dateFilter },
    orderBy: { generatedAt: "desc" },
    take: limit,
  });

  return openApiSuccess(editions, { limit, date: date ?? undefined });
}
