"use client";
import { createContext, type ReactNode, useContext, useEffect, useMemo, useState } from "react";
import { dayKey, formatDayKey, formatter } from "@/lib/dates";

/** Often enough that "3 min" on the transit card is never far off. Divides a minute, so the clock turns on time. */
const TICK_MS = 10_000;

type Clock = {
  /** Current time, updated every few seconds and at the start of each minute. */
  now: number;
  today: string;
  timeZone: string;
  locale: string;
  format: (time: number, options: Intl.DateTimeFormatOptions) => string;
  formatDay: (key: string, options: Intl.DateTimeFormatOptions) => string;
  dayKey: (time: number) => string;
};

const ClockContext = createContext<Clock | null>(null);

type Props = {
  /** The server's render time, so the first client render matches the HTML. */
  initialNow: number;
  timeZone: string;
  locale: string;
  children: ReactNode;
};

/** One shared clock and the formatters for the configured time zone. */
export function ClockProvider({ initialNow, timeZone, locale, children }: Props) {
  const [now, setNow] = useState(initialNow);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const tick = () => {
      setNow(Date.now());
      timer = setTimeout(tick, TICK_MS - (Date.now() % TICK_MS));
    };
    tick();
    return () => clearTimeout(timer);
  }, []);

  const clock = useMemo<Clock>(
    () => ({
      now,
      today: dayKey(now, timeZone),
      timeZone,
      locale,
      format: (time, options) => formatter(locale, { ...options, timeZone }).format(time),
      formatDay: (key, options) => formatDayKey(key, locale, options),
      dayKey: (time) => dayKey(time, timeZone),
    }),
    [now, timeZone, locale],
  );

  return <ClockContext value={clock}>{children}</ClockContext>;
}

export function useClock(): Clock {
  const clock = useContext(ClockContext);
  if (!clock) throw new Error("useClock must be used inside <ClockProvider>");
  return clock;
}
