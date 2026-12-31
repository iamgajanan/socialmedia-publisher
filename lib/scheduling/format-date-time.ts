const FALLBACK_TIME_ZONE = "Asia/Kolkata";

/** Dates must always be shown in the workspace timezone: the server itself runs in UTC. */
export function formatDateTime(value: string | null | undefined, timeZone: string | null | undefined, fallback = "—") {
  const date = value ? new Date(value) : null;
  if (!date || Number.isNaN(date.getTime())) return fallback;
  const format = (zone: string) => new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "short", timeZone: zone }).format(date);
  try { return format(timeZone || FALLBACK_TIME_ZONE); } catch { return format(FALLBACK_TIME_ZONE); }
}
