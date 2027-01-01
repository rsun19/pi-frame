import "server-only";
import { randomUUID } from "node:crypto";
import ICAL from "ical.js";
import { z } from "zod";
import { addDays, dayKey } from "@/lib/dates";
import { REFRESH_MS } from "@/lib/live";
import type { CalendarEvent, CalendarSource } from "@/lib/types";
import { ApiError } from "./api";
import { getConfig } from "./config";
import { fetchText } from "./http";
import { invalidate, liveSource } from "./live-source";
import { readSettings, type StoredCalendar, updateSettings } from "./storage";

type Time = InstanceType<typeof ICAL.Time>;
type Event = InstanceType<typeof ICAL.Event>;
type Range = { start: number; end: number; startDay: string; endDay: string };

/** Guards against endless rules (e.g. a daily event since 2010 with no end). */
const MAX_OCCURRENCES = 10_000;

function toEvent(event: Event, start: Time, end: Time, calendar: number): CalendarEvent {
  const base = {
    id: `${calendar}:${event.uid}:${start.toString()}`,
    title: event.summary || "Busy",
    location: event.location || null,
    calendar,
  };
  return start.isDate
    ? { ...base, allDay: true, startDay: start.toString(), endDay: end.toString() }
    : { ...base, allDay: false, start: start.toJSDate().getTime(), end: end.toJSDate().getTime() };
}

function inRange(event: CalendarEvent, range: Range): boolean {
  return event.allDay
    ? event.endDay > range.startDay && event.startDay < range.endDay
    : event.end > range.start && event.start < range.end;
}

function isCancelled(event: Event): boolean {
  return event.component.getFirstPropertyValue("status") === "CANCELLED";
}

function parseCalendar(ics: string, calendar: number, range: Range): CalendarEvent[] {
  const root = new ICAL.Component(ICAL.parse(ics));
  if (root.name !== "vcalendar") throw new Error("Not an iCal calendar");
  for (const zone of root.getAllSubcomponents("vtimezone")) {
    ICAL.TimezoneService.register(zone);
  }

  // Edited occurrences of a repeating event arrive as separate VEVENTs with a RECURRENCE-ID.
  const masters = new Map<string, Event>();
  const exceptions: Event[] = [];
  for (const component of root.getAllSubcomponents("vevent")) {
    const event = new ICAL.Event(component);
    if (event.isRecurrenceException()) exceptions.push(event);
    else masters.set(event.uid, event);
  }
  for (const exception of exceptions) {
    const master = masters.get(exception.uid);
    if (master) master.relateException(exception);
    else masters.set(`${exception.uid}:${exception.startDate.toString()}`, exception);
  }

  const events: CalendarEvent[] = [];
  for (const event of masters.values()) {
    if (!event.isRecurring()) {
      if (!isCancelled(event)) events.push(toEvent(event, event.startDate, event.endDate, calendar));
      continue;
    }

    const iterator = event.iterator();
    for (let i = 0, next = iterator.next(); next && i < MAX_OCCURRENCES; i++, next = iterator.next()) {
      if (next.toJSDate().getTime() > range.end) break;
      const details = event.getOccurrenceDetails(next);
      if (!isCancelled(details.item)) {
        events.push(toEvent(details.item, details.startDate, details.endDate, calendar));
      }
    }
  }
  return events.filter((event) => inRange(event, range));
}

function upcomingRange(): Range {
  const { TIME_ZONE, CALENDAR_DAYS } = getConfig();
  const now = Date.now();
  const today = dayKey(now, TIME_ZONE);
  return { start: now, end: now + CALENDAR_DAYS * 86_400_000, startDay: today, endDay: addDays(today, CALENDAR_DAYS) };
}

function parseUrl(value: string): URL | null {
  try {
    return new URL(value);
  } catch {
    return null;
  }
}

/** Google shows some addresses as webcal://, which is just https. */
function normalizeUrl(url: string): string {
  return url.trim().replace(/^webcal:/i, "https:");
}

async function loadCalendar(): Promise<CalendarEvent[]> {
  const { calendars } = await readSettings();
  const range = upcomingRange();
  const results = await Promise.allSettled(
    calendars.map(async (calendar, index) => parseCalendar(await fetchText(calendar.url), index, range)),
  );

  const failures = results.filter((result) => result.status === "rejected");
  if (failures.length && failures.length === results.length) throw failures[0].reason;
  for (const failure of failures) console.error("[calendar] one calendar failed:", failure.reason);

  const { TIME_ZONE } = getConfig();
  return results
    .flatMap((result) => (result.status === "fulfilled" ? result.value : []))
    .sort((a, b) => sortKey(a, TIME_ZONE).localeCompare(sortKey(b, TIME_ZONE)));
}

/** All-day events sort before timed events on the same day. */
function sortKey(event: CalendarEvent, timeZone: string): string {
  return event.allDay
    ? `${event.startDay} 0`
    : `${dayKey(event.start, timeZone)} 1 ${String(event.start).padStart(15, "0")}`;
}

const CACHE_KEY = "calendar";

export const getCalendar = liveSource(CACHE_KEY, REFRESH_MS.calendar, loadCalendar);

// ---- Managing calendars (from the phone page) -------------------------------

/** Secret addresses stay on the Pi; the phone only sees each calendar's name and host. */
const toSource = ({ id, name, url }: StoredCalendar): CalendarSource => ({ id, name, host: new URL(url).host });

export async function listCalendars(): Promise<CalendarSource[]> {
  return (await readSettings()).calendars.map(toSource);
}

const newCalendarSchema = z.object({ name: z.string().trim().min(1).max(60), url: z.string().trim().min(1) });

/** Adds a calendar after checking that its address really serves a readable calendar. */
export async function addCalendar(input: unknown): Promise<CalendarSource[]> {
  const parsed = newCalendarSchema.safeParse(input);
  if (!parsed.success) throw new ApiError("Give the calendar a name and an address", 400);

  const url = parseUrl(normalizeUrl(parsed.data.url));
  if (url?.protocol !== "https:") throw new ApiError("Calendar addresses start with https://", 400);
  try {
    parseCalendar(await fetchText(url), 0, upcomingRange());
  } catch {
    throw new ApiError("Couldn't read a calendar at that address. Copy the whole secret iCal address.", 400);
  }

  const settings = await updateSettings((current) => ({
    ...current,
    calendars: [...current.calendars, { id: randomUUID(), name: parsed.data.name, url: url.toString() }],
  }));
  invalidate(CACHE_KEY);
  return settings.calendars.map(toSource);
}

export async function removeCalendar(id: string): Promise<CalendarSource[]> {
  const settings = await updateSettings((current) => ({
    ...current,
    calendars: current.calendars.filter((calendar) => calendar.id !== id),
  }));
  invalidate(CACHE_KEY);
  return settings.calendars.map(toSource);
}
