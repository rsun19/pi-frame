import "server-only";
import { isScreenOn, type ScreenSettings } from "@/lib/screen";
import { ApiError } from "./api";
import { getConfig } from "./config";
import { liveSource } from "./live-source";
import { readSettings, screenSchema, updateSettings } from "./storage";

/**
 * The display powers off this long after the page goes black. The page checks once a minute, so
 * its cover is always up first and a waking tap can't reach a card.
 */
const POWER_OFF_DELAY_MS = 90_000;

// Reading a small file is cheap, so always read it fresh (ttl 0) but keep the Live shape.
export const getScreen = liveSource("screen", 0, async () => (await readSettings()).screen);

export async function saveScreen(input: unknown): Promise<ScreenSettings> {
  const parsed = screenSchema.safeParse(input);
  if (!parsed.success) throw new ApiError("Check the times and try again", 400);
  if (parsed.data.onFrom === parsed.data.onUntil) throw new ApiError("Choose two different times", 400);
  return (await updateSettings((settings) => ({ ...settings, screen: parsed.data }))).screen;
}

/** Whether the kiosk should power the display, given how long ago it was last touched. */
export async function isDisplayPowered(idleMs: number): Promise<boolean> {
  const { screen } = await readSettings();
  const now = Date.now();
  const { TIME_ZONE } = getConfig();
  return [now, now - POWER_OFF_DELAY_MS].some((time) => isScreenOn(screen, time, now - idleMs, TIME_ZONE));
}
