import { normalizeTimeZone, zonedDateTimeToUtc } from "./timezone.ts";

/** Calendar days are plain "YYYY-MM-DD" keys in the workspace timezone. */
export function dayKey(value: string | Date, timeZone: string) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: normalizeTimeZone(timeZone), year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(value));
}

export function addDays(key: string, days: number) {
  const [year, month, day] = key.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day + days)).toISOString().slice(0, 10);
}

/** Monday of the week that contains the day. */
export function weekStart(key: string) {
  const weekday = new Date(`${key}T00:00:00Z`).getUTCDay();
  return addDays(key, -((weekday + 6) % 7));
}

export function parseMonth(value: string | undefined, todayKey: string) {
  return value && /^\d{4}-(0[1-9]|1[0-2])$/.test(value) ? value : todayKey.slice(0, 7);
}

export function shiftMonth(month: string, offset: number) {
  const [year, number] = month.split("-").map(Number);
  return new Date(Date.UTC(year, number - 1 + offset, 1)).toISOString().slice(0, 7);
}

/** Whole weeks, Monday first, that cover the month. */
export function monthDays(month: string) {
  const first = weekStart(`${month}-01`);
  const end = `${shiftMonth(month, 1)}-01`;
  const days: string[] = [];
  for (let day = first; day < end || days.length % 7 !== 0; day = addDays(day, 1)) days.push(day);
  return days;
}

/** The moment a workspace day begins, as UTC. */
export function startOfDay(key: string, timeZone: string) {
  return (zonedDateTimeToUtc(`${key}T00:00`, timeZone) ?? new Date(`${key}T00:00:00Z`)).toISOString();
}

export function formatDay(key: string, options: Intl.DateTimeFormatOptions) {
  return new Intl.DateTimeFormat("en-IN", { ...options, timeZone: "UTC" }).format(new Date(`${key}T00:00:00Z`));
}

export function formatTime(value: string, timeZone: string) {
  return new Intl.DateTimeFormat("en-IN", { hour: "numeric", minute: "2-digit", timeZone: normalizeTimeZone(timeZone) }).format(new Date(value));
}
