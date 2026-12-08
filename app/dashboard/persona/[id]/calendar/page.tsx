import { orNotFound } from "../orNotFound";
import { getSession } from "@/services/auth/session";
import { listEvents } from "@/services/calendar";
import { CalendarGrid } from "@/components/calendar/CalendarGrid";

export default async function CalendarPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const session = await getSession();
  const events = session ? await orNotFound(listEvents(session.userId, id)) : [];

  return (
    <main className="flex flex-1 flex-col gap-6 p-8">
      <div>
        <h1 className="text-2xl font-semibold text-text-primary">Calendar</h1>
        <p className="text-text-secondary">Schedule and manage your content publishing calendar.</p>
      </div>
      <CalendarGrid
        personaId={id}
        events={events.map((event) => ({
          id: event.id,
          title: event.title,
          date: event.date.toISOString(),
        }))}
      />
    </main>
  );
}
