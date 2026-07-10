import { prisma } from "@/lib/prisma";
import { getPersona } from "@/services/persona";
import type { CreateEventInput } from "./schemas";

export class EventNotFoundError extends Error {}

export async function listEvents(userId: string, personaId: string) {
  await getPersona(userId, personaId);
  return prisma.calendarEvent.findMany({
    where: { personaId },
    orderBy: { date: "asc" },
  });
}

export async function createEvent(userId: string, personaId: string, input: CreateEventInput) {
  await getPersona(userId, personaId);
  return prisma.calendarEvent.create({
    data: { personaId, title: input.title, date: new Date(input.date) },
  });
}

export async function deleteEvent(userId: string, personaId: string, eventId: string) {
  await getPersona(userId, personaId);
  const event = await prisma.calendarEvent.findFirst({ where: { id: eventId, personaId } });
  if (!event) throw new EventNotFoundError("Event not found");
  await prisma.calendarEvent.delete({ where: { id: eventId } });
}
