import { ScheduleTimeError } from "./errors";

export const DEFAULT_TIMEZONE = "America/New_York";
export const MIN_LEAD_MINUTES = 2;
export const MAX_HORIZON_DAYS = 60;

const LOCAL_PATTERN = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/;

type Fields = { year: number; month: number; day: number; hour: number; minute: number };

function formatter(timeZone: string) {
  return new Intl.DateTimeFormat("en-US", {
    timeZone,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

function zonedFields(instant: Date, timeZone: string) {
  const values: Record<string, number> = {};
  for (const part of formatter(timeZone).formatToParts(instant)) {
    if (part.type !== "literal") values[part.type] = Number(part.value);
  }
  return values;
}

// Offset of the zone from UTC at this instant, in ms (negative west of Greenwich).
function offsetAt(instantMs: number, timeZone: string) {
  const v = zonedFields(new Date(instantMs), timeZone);
  const asUtc = Date.UTC(v.year, v.month - 1, v.day, v.hour, v.minute, v.second);
  return asUtc - Math.floor(instantMs / 1000) * 1000;
}

export function isValidTimezone(timeZone: string) {
  try {
    formatter(timeZone);
    return true;
  } catch {
    return false;
  }
}

function parseLocal(local: string): Fields {
  const match = LOCAL_PATTERN.exec(local);
  if (!match) throw new ScheduleTimeError("Pick a valid date and time");
  const [year, month, day, hour, minute] = match.slice(1).map(Number);
  const check = new Date(Date.UTC(year, month - 1, day, hour, minute));
  const sameDate = check.getUTCFullYear() === year && check.getUTCMonth() === month - 1 && check.getUTCDate() === day;
  if (!sameDate || hour > 23 || minute > 59) throw new ScheduleTimeError("Pick a valid date and time");
  return { year, month, day, hour, minute };
}

// Converts a wall-clock time in an IANA zone to the real instant, correct across DST changes.
// A time inside the spring-forward gap does not exist, so it is rejected instead of shifted.
export function localToUtc(local: string, timeZone: string): Date {
  if (!isValidTimezone(timeZone)) throw new ScheduleTimeError("The saved time zone is not valid");
  const { year, month, day, hour, minute } = parseLocal(local);
  const wallAsUtc = Date.UTC(year, month - 1, day, hour, minute);
  const firstGuess = wallAsUtc - offsetAt(wallAsUtc, timeZone);
  const result = wallAsUtc - offsetAt(firstGuess, timeZone);

  const back = zonedFields(new Date(result), timeZone);
  const roundTrips = back.hour === hour && back.minute === minute && back.day === day;
  if (!roundTrips) throw new ScheduleTimeError("That local time does not exist because of a clock change. Pick another time");
  return new Date(result);
}

// Wall-clock string of an instant in a zone, in the same shape the date-time input uses.
export function utcToLocal(instant: Date, timeZone: string) {
  const v = zonedFields(instant, timeZone);
  const pad = (n: number, width = 2) => String(n).padStart(width, "0");
  return `${pad(v.year, 4)}-${pad(v.month)}-${pad(v.day)}T${pad(v.hour)}:${pad(v.minute)}`;
}

export function resolveSchedule(local: string, timeZone: string, now = new Date()): Date {
  const when = localToUtc(local, timeZone);
  const lead = when.getTime() - now.getTime();
  if (lead < MIN_LEAD_MINUTES * 60_000) {
    throw new ScheduleTimeError(`Pick a time at least ${MIN_LEAD_MINUTES} minutes from now`);
  }
  if (lead > MAX_HORIZON_DAYS * 24 * 3_600_000) {
    throw new ScheduleTimeError(`Pick a time within the next ${MAX_HORIZON_DAYS} days`);
  }
  return when;
}
