import "server-only";
import { isScreenOn } from "@/lib/screen";
import { getConfig } from "./config";
import { readSettings, updateSettings } from "./storage";

/**
 * The display powers off this long after the page goes black. The page follows changes
 * within seconds, so its cover is always up first and a waking tap can't reach a card.
 */
const POWER_OFF_DELAY_MS = 90_000;

/** Whether the kiosk should power the display, given how long ago it was last touched. */
export async function isDisplayPowered(idleMs: number): Promise<boolean> {
  const { screen, sleptAt } = await readSettings();
  const now = Date.now();
  // A touch lights the display by itself and makes the page clear this.
  if (sleptAt !== null) return now - sleptAt < POWER_OFF_DELAY_MS;
  const { TIME_ZONE } = getConfig();
  return [now, now - POWER_OFF_DELAY_MS].some((time) => isScreenOn(screen, time, now - idleMs, TIME_ZONE));
}

export async function setAsleep(asleep: boolean): Promise<void> {
  await updateSettings((settings) => ({ ...settings, sleptAt: asleep ? Date.now() : null }));
}
