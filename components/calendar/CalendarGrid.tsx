"use client";

import { useState } from "react";
import { ChevronLeft, ChevronRight, Plus } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { NewEventModal } from "@/components/calendar/NewEventModal";

type CalendarEventData = { id: string; title: string; date: string };

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function toDateKey(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function buildMonthGrid(monthAnchor: Date) {
  const firstOfMonth = new Date(monthAnchor.getFullYear(), monthAnchor.getMonth(), 1);
  const gridStart = new Date(firstOfMonth);
  gridStart.setDate(firstOfMonth.getDate() - firstOfMonth.getDay());

  return Array.from({ length: 42 }, (_, i) => {
    const day = new Date(gridStart);
    day.setDate(gridStart.getDate() + i);
    return day;
  });
}

export function CalendarGrid({
  personaId,
  events,
}: {
  personaId: string;
  events: CalendarEventData[];
}) {
  const [monthAnchor, setMonthAnchor] = useState(() => new Date());
  const [modalDate, setModalDate] = useState<string | null>(null);
  const today = new Date();

  const eventsByDay = events.reduce<Record<string, CalendarEventData[]>>((acc, event) => {
    const key = toDateKey(new Date(event.date));
    acc[key] = acc[key] ? [...acc[key], event] : [event];
    return acc;
  }, {});

  const days = buildMonthGrid(monthAnchor);
  const monthLabel = monthAnchor.toLocaleDateString(undefined, { month: "long", year: "numeric" });

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Button
            variant="secondary"
            onClick={() => setMonthAnchor(new Date())}
          >
            Today
          </Button>
          <button
            type="button"
            aria-label="Previous month"
            onClick={() => setMonthAnchor(new Date(monthAnchor.getFullYear(), monthAnchor.getMonth() - 1, 1))}
            className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-lg text-text-secondary hover:bg-surface-border"
          >
            <ChevronLeft className="h-4 w-4" aria-hidden />
          </button>
          <button
            type="button"
            aria-label="Next month"
            onClick={() => setMonthAnchor(new Date(monthAnchor.getFullYear(), monthAnchor.getMonth() + 1, 1))}
            className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-lg text-text-secondary hover:bg-surface-border"
          >
            <ChevronRight className="h-4 w-4" aria-hidden />
          </button>
          <h2 className="text-xl font-semibold text-text-primary">{monthLabel}</h2>
        </div>
        <Button onClick={() => setModalDate(toDateKey(today))}>
          <Plus className="h-4 w-4" aria-hidden />
          New event
        </Button>
      </div>

      <div className="grid grid-cols-7 overflow-hidden rounded-lg border border-surface-border">
        {WEEKDAYS.map((weekday) => (
          <div
            key={weekday}
            className="border-b border-surface-border bg-surface px-2 py-2 text-center text-xs font-medium text-text-secondary"
          >
            {weekday}
          </div>
        ))}
        {days.map((day) => {
          const key = toDateKey(day);
          const isToday = key === toDateKey(today);
          const isCurrentMonth = day.getMonth() === monthAnchor.getMonth();
          const dayEvents = eventsByDay[key] ?? [];

          return (
            <button
              key={key}
              type="button"
              onClick={() => setModalDate(key)}
              className={`flex min-h-24 flex-col gap-1 border-b border-r border-surface-border p-2 text-left transition-colors duration-200 hover:bg-surface-border ${
                isCurrentMonth ? "bg-background" : "bg-background/40"
              }`}
            >
              <span
                className={`flex h-6 w-6 items-center justify-center rounded-full text-sm ${
                  isToday ? "bg-primary text-white" : "text-text-secondary"
                } ${!isCurrentMonth ? "opacity-40" : ""}`}
              >
                {day.getDate()}
              </span>
              {dayEvents.map((event) => (
                <span
                  key={event.id}
                  className="truncate rounded bg-primary/15 px-1.5 py-0.5 text-xs text-text-primary"
                >
                  {event.title}
                </span>
              ))}
            </button>
          );
        })}
      </div>

      {modalDate && (
        <NewEventModal
          personaId={personaId}
          defaultDate={modalDate}
          onClose={() => setModalDate(null)}
        />
      )}
    </div>
  );
}
