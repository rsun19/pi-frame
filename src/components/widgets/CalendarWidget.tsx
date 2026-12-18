"use client";
import EventIcon from "@mui/icons-material/Event";
import Box from "@mui/material/Box";
import Divider from "@mui/material/Divider";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import { type Theme, useTheme } from "@mui/material/styles";
import { addDays } from "@/lib/dates";
import { useLive } from "@/lib/client/useLive";
import type { Live } from "@/lib/live";
import type { CalendarEvent } from "@/lib/types";
import { useClock } from "../ClockProvider";
import { ExpandableCard } from "../ExpandableCard";

type Day = { key: string; events: CalendarEvent[] };

/** Each calendar gets a color, in the order the URLs are configured. */
const calendarColors = (theme: Theme) => [
  theme.palette.primary.main,
  theme.palette.secondary.main,
  theme.palette.warning.main,
  theme.palette.info.main,
  theme.palette.success.main,
];

type DayClock = { now: number; today: string; dayKey: (time: number) => string };

/** Timed events already under way are listed under today. */
function eventDays(event: CalendarEvent, { now, today, dayKey }: DayClock): string[] {
  if (!event.allDay) return [event.start < now ? today : dayKey(event.start)];
  const days: string[] = [];
  for (let day = event.startDay < today ? today : event.startDay; day < event.endDay; day = addDays(day, 1)) {
    days.push(day);
  }
  return days;
}

/** Buckets upcoming events by day; multi-day all-day events appear on each day they cover. */
function groupByDay(events: CalendarEvent[], clock: DayClock): Day[] {
  const days = new Map<string, CalendarEvent[]>();
  for (const event of events) {
    const upcoming = event.allDay ? event.endDay > clock.today : event.end > clock.now;
    if (!upcoming) continue;
    for (const key of eventDays(event, clock)) {
      days.set(key, [...(days.get(key) ?? []), event]);
    }
  }
  return [...days.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([key, dayEvents]) => ({ key, events: dayEvents }));
}

export function CalendarWidget({ initial }: { initial: Live<CalendarEvent[]> }) {
  const [live] = useLive("calendar", initial);
  const clock = useClock();
  const days = groupByDay(live.data ?? [], clock);

  return (
    <ExpandableCard title="Coming up" icon={<EventIcon fontSize="small" />} live={live} expanded={<Agenda days={days} />}>
      <UpNext days={days} limit={4} />
    </ExpandableCard>
  );
}

function useDayLabel() {
  const { today, formatDay } = useClock();
  return (key: string, options: Intl.DateTimeFormatOptions) =>
    key === today ? "Today" : key === addDays(today, 1) ? "Tomorrow" : formatDay(key, options);
}

const Empty = () => <Typography color="text.secondary">Nothing planned</Typography>;

/** Compact card: one line per event, each labeled with its day. */
function UpNext({ days, limit }: { days: Day[]; limit: number }) {
  const dayLabel = useDayLabel();
  const rows = days.flatMap((day) => day.events.map((event) => ({ day: day.key, event }))).slice(0, limit);
  if (!rows.length) return <Empty />;

  return (
    <Stack spacing={1}>
      {rows.map(({ day, event }) => (
        <EventRow key={`${day}:${event.id}`} event={event} day={dayLabel(day, { weekday: "short", month: "short", day: "numeric" })} />
      ))}
    </Stack>
  );
}

/** Expanded view: events grouped under day headings. */
function Agenda({ days }: { days: Day[] }) {
  const dayLabel = useDayLabel();
  if (!days.length) return <Empty />;

  return (
    <Stack spacing={2.5} divider={<Divider flexItem />}>
      {days.map((day) => (
        <Stack key={day.key} spacing={1}>
          <Typography variant="h4" color="text.secondary">
            {dayLabel(day.key, { weekday: "long", month: "short", day: "numeric" })}
          </Typography>
          {day.events.map((event) => (
            <EventRow key={event.id} event={event} />
          ))}
        </Stack>
      ))}
    </Stack>
  );
}

/** Without `day`, the row is the larger expanded style with end times and locations. */
function EventRow({ event, day }: { event: CalendarEvent; day?: string }) {
  const theme = useTheme();
  const { format } = useClock();
  const colors = calendarColors(theme);
  const dense = day !== undefined;
  const time = (value: number) => format(value, { hour: "numeric", minute: "2-digit" });
  const when = event.allDay ? "All day" : dense ? time(event.start) : `${time(event.start)} – ${time(event.end)}`;

  return (
    <Stack direction="row" spacing={1.5} sx={{ alignItems: "center", minWidth: 0 }}>
      <Box sx={{ width: 4, alignSelf: "stretch", borderRadius: 1, bgcolor: colors[event.calendar % colors.length] }} />
      {dense && (
        <Typography variant="body2" sx={{ width: 96, flexShrink: 0, fontWeight: 600 }} noWrap>
          {day}
        </Typography>
      )}
      <Typography variant={dense ? "body2" : "body1"} color="text.secondary" sx={{ width: dense ? 64 : 160, flexShrink: 0 }}>
        {when}
      </Typography>
      <Stack sx={{ minWidth: 0 }}>
        <Typography variant={dense ? "body2" : "h4"} noWrap sx={{ fontWeight: dense ? 500 : 600 }}>
          {event.title}
        </Typography>
        {!dense && event.location && (
          <Typography variant="body2" color="text.secondary" noWrap>
            {event.location}
          </Typography>
        )}
      </Stack>
    </Stack>
  );
}
