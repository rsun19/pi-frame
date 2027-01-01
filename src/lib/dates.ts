/** Time-zone-aware date helpers shared by server and client. Day keys are `YYYY-MM-DD`. */

const DAY_MS = 24 * 60 * 60 * 1000;
const formatterCache = new Map<string, Intl.DateTimeFormat>();

/** Intl formatters are slow to build (noticeably so on a Pi Zero), so reuse them. */
export function formatter(locale: string, options: Intl.DateTimeFormatOptions): Intl.DateTimeFormat {
  const key = `${locale}|${JSON.stringify(options)}`;
  let cached = formatterCache.get(key);
  if (!cached) {
    cached = new Intl.DateTimeFormat(locale, options);
    formatterCache.set(key, cached);
  }
  return cached;
}

export function dayKey(time: number, timeZone: string): string {
  const parts = formatter("en-US", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(time);
  const part = (type: Intl.DateTimeFormatPartTypes) => parts.find((p) => p.type === type)?.value;
  return `${part("year")}-${part("month")}-${part("day")}`;
}

/** Noon UTC on the given day: safe to format with `timeZone: "UTC"` without shifting days. */
function dayKeyToUtcNoon(key: string): number {
  const [year, month, day] = key.split("-").map(Number);
  return Date.UTC(year, month - 1, day, 12);
}

export function addDays(key: string, days: number): string {
  return new Date(dayKeyToUtcNoon(key) + days * DAY_MS).toISOString().slice(0, 10);
}

export function formatDayKey(key: string, locale: string, options: Intl.DateTimeFormatOptions): string {
  return formatter(locale, { ...options, timeZone: "UTC" }).format(dayKeyToUtcNoon(key));
}

/** "23:00" as the locale writes it, e.g. "11:00 PM". */
export function formatTimeOfDay(time: string, locale: string): string {
  const options = { hour: "numeric", minute: "2-digit", timeZone: "UTC" } as const;
  return formatter(locale, options).format(Date.parse(`1970-01-01T${time}Z`));
}
