import { prisma } from "@/lib/prisma";
import { getPersona } from "@/services/persona";
import { PLAN_DETAILS, CREDIT_COSTS, type Plan } from "./plans";

export class InsufficientCreditsError extends Error {}

export async function getSubscription(userId: string, personaId: string) {
  await getPersona(userId, personaId);
  return prisma.subscription.findUnique({ where: { personaId } });
}

// Mock checkout: no real payment provider is called. Choosing a plan immediately grants
// its credit allotment — swapped for real Stripe billing in Phase 12.
export async function choosePlan(userId: string, personaId: string, plan: Plan) {
  await getPersona(userId, personaId);

  const subscription = await prisma.subscription.upsert({
    where: { personaId },
    create: { personaId, plan },
    update: { plan, createdAt: new Date() },
  });

  await prisma.user.update({
    where: { id: userId },
    data: { credits: { increment: PLAN_DETAILS[plan].creditGrant } },
  });

  return subscription;
}

export async function getUserCredits(userId: string) {
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { credits: true } });
  return user?.credits ?? 0;
}

export async function addCredits(userId: string, amount: number) {
  const user = await prisma.user.update({
    where: { id: userId },
    data: { credits: { increment: amount } },
    select: { credits: true },
  });
  return user.credits;
}

// One conditional update is both the balance check and the charge, so simultaneous requests
// cannot each pass a check and overdraw the account.
export async function deductCredits(userId: string, type: string) {
  const cost = CREDIT_COSTS[type] ?? 0;
  if (cost <= 0) return;
  const { count } = await prisma.user.updateMany({
    where: { id: userId, credits: { gte: cost } },
    data: { credits: { decrement: cost } },
  });
  if (count === 0) throw new InsufficientCreditsError("Not enough credits for this action");
}
