import { formatter } from "@/lib/dates";

/** When the frame's screen is lit. Set from the phone page's Settings tab. */
export type ScreenSettings = {
  /** False keeps the screen on around the clock. */
  scheduled: boolean;
  /** `HH:MM` in the frame's time zone. The range may cross midnight, e.g. 09:00 to 01:00. */
  onFrom: string;
  onUntil: string;
  /** How long the screen stays lit after a touch outside those hours. */
  wakeMinutes: number;
};

export const WAKE_MINUTES = { min: 1, max: 60 } as const;

/** Wall-clock time as `HH:MM`, which sorts and compares as plain text. */
function timeOfDay(time: number, timeZone: string): string {
  return formatter("en-GB", { timeZone, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(time);
}

/** The one rule for the screen, used by the page (black cover) and the kiosk (display power). */
export function isScreenOn(screen: ScreenSettings, now: number, lastTouch: number, timeZone: string): boolean {
  if (!screen.scheduled || now - lastTouch < screen.wakeMinutes * 60_000) return true;
  const time = timeOfDay(now, timeZone);
  const { onFrom, onUntil } = screen;
  return onFrom < onUntil ? time >= onFrom && time < onUntil : time >= onFrom || time < onUntil;
}
