import "server-only";
import ICAL from "ical.js";
import { addDays, dayKey } from "@/lib/dates";
import { REFRESH_MS } from "@/lib/live";
import type { CalendarEvent } from "@/lib/types";
import { getConfig } from "./config";
import { fetchText } from "./http";
import { liveSource } from "./live-source";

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

async function loadCalendar(): Promise<CalendarEvent[]> {
  const config = getConfig();
  const now = Date.now();
  const today = dayKey(now, config.TIME_ZONE);
  const endDay = addDays(today, config.CALENDAR_DAYS);
  const range: Range = { start: now, end: now + config.CALENDAR_DAYS * 86_400_000, startDay: today, endDay };

  const results = await Promise.allSettled(
    config.CALENDAR_ICS_URLS.map(async (url, index) =>
      parseCalendar(await fetchText(url.replace(/^webcal:/, "https:")), index, range),
    ),
  );

  const failures = results.filter((result) => result.status === "rejected");
  if (failures.length && failures.length === results.length) throw failures[0].reason;
  for (const failure of failures) console.error("[calendar] one calendar failed:", failure.reason);

  return results
    .flatMap((result) => (result.status === "fulfilled" ? result.value : []))
    .sort((a, b) => sortKey(a, config.TIME_ZONE).localeCompare(sortKey(b, config.TIME_ZONE)));
}

/** All-day events sort before timed events on the same day. */
function sortKey(event: CalendarEvent, timeZone: string): string {
  return event.allDay
    ? `${event.startDay} 0`
    : `${dayKey(event.start, timeZone)} 1 ${String(event.start).padStart(15, "0")}`;
}

export const getCalendar = liveSource("calendar", REFRESH_MS.calendar, loadCalendar);
