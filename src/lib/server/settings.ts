import "server-only";
import type { FrameSettings, FrameState } from "@/lib/settings";
import { ApiError } from "./api";
import { liveSource } from "./live-source";
import { frameSettingsSchema, readSettings, updateSettings } from "./storage";

/** Leaves out the calendars: their secret addresses never leave the server. */
export async function readFrameState(): Promise<FrameState> {
  const { screen, slideshow, sleptAt } = await readSettings();
  return { screen, slideshow, sleptAt };
}

// Reading a small file is cheap, so always read it fresh (ttl 0) but keep the Live shape.
export const getFrameState = liveSource("settings", 0, readFrameState);

export async function saveFrameSettings(input: unknown): Promise<FrameSettings> {
  const parsed = frameSettingsSchema.safeParse(input);
  if (!parsed.success) throw new ApiError("Check the settings and try again", 400);
  const { onFrom, onUntil } = parsed.data.screen;
  if (onFrom === onUntil) throw new ApiError("Choose two different times", 400);
  await updateSettings((settings) => ({ ...settings, ...parsed.data }));
  return parsed.data;
}
