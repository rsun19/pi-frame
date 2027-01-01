"use client";
import { createContext, type ReactNode, useContext } from "react";
import { useLive } from "@/lib/client/useLive";
import type { Live } from "@/lib/live";
import { DEFAULT_SETTINGS, type FrameSettings } from "@/lib/settings";

const SettingsContext = createContext<FrameSettings>(DEFAULT_SETTINGS);

/** The frame's current settings; a change made on a phone arrives within a minute. */
export const useFrameSettings = () => useContext(SettingsContext);

/** Sits outside SleepProvider, so it keeps following changes while the frame is asleep. */
export function SettingsProvider({ initial, children }: { initial: Live<FrameSettings>; children: ReactNode }) {
  const [{ data }] = useLive<FrameSettings>("settings", initial);
  return <SettingsContext value={data ?? DEFAULT_SETTINGS}>{children}</SettingsContext>;
}
