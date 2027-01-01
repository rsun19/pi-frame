import "server-only";
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";
import { z } from "zod";
import { WAKE_MINUTES } from "@/lib/screen";
import { DEFAULT_SETTINGS, SLIDE_SECONDS } from "@/lib/settings";
import { getConfig } from "./config";

/** A folder inside DATA_DIR, created on first use. */
export async function dataDir(...segments: string[]): Promise<string> {
  const dir = path.resolve(getConfig().DATA_DIR, ...segments);
  await mkdir(dir, { recursive: true });
  return dir;
}

const calendarSchema = z.object({ id: z.string(), name: z.string(), url: z.url() });
const timeOfDay = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);

export const frameSettingsSchema = z.object({
  screen: z.object({
    scheduled: z.boolean(),
    onFrom: timeOfDay,
    onUntil: timeOfDay,
    wakeMinutes: z.number().int().min(WAKE_MINUTES.min).max(WAKE_MINUTES.max),
  }),
  slideshow: z.object({ seconds: z.number().int().min(SLIDE_SECONDS.min).max(SLIDE_SECONDS.max) }),
});

const settingsSchema = z.object({
  calendars: z.array(calendarSchema).default([]),
  screen: frameSettingsSchema.shape.screen.default(DEFAULT_SETTINGS.screen),
  slideshow: frameSettingsSchema.shape.slideshow.default(DEFAULT_SETTINGS.slideshow),
  /** Saved, so a power cut while everyone is out doesn't light the screen again. */
  sleptAt: z.number().nullable().default(null),
});

export type StoredCalendar = z.infer<typeof calendarSchema>;
export type Settings = z.infer<typeof settingsSchema>;

const SETTINGS_FILE = "settings.json";

async function settingsPath(): Promise<string> {
  return path.join(await dataDir(), SETTINGS_FILE);
}

export async function readSettings(): Promise<Settings> {
  try {
    return settingsSchema.parse(JSON.parse(await readFile(await settingsPath(), "utf8")));
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return settingsSchema.parse({});
    throw error;
  }
}

// Changes run one after another so two phones saving at once can't overwrite each other.
let queue: Promise<unknown> = Promise.resolve();

/** Applies a change to settings.json, writing via a temporary file so a power cut can't corrupt it. */
export function updateSettings(change: (settings: Settings) => Settings): Promise<Settings> {
  const run = queue.then(async () => {
    const next = settingsSchema.parse(change(await readSettings()));
    const file = await settingsPath();
    await writeFile(`${file}.tmp`, JSON.stringify(next, null, 2));
    await rename(`${file}.tmp`, file);
    return next;
  });
  queue = run.catch(() => undefined);
  return run;
}
