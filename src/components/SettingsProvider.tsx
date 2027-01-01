"use client";
import { createContext, type ReactNode, useContext } from "react";
import { useLive } from "@/lib/client/useLive";
import type { Live } from "@/lib/live";
import { DEFAULT_SETTINGS, type FrameState } from "@/lib/settings";

const DEFAULT_STATE: FrameState = { ...DEFAULT_SETTINGS, sleptAt: null };
const SettingsContext = createContext<FrameState>(DEFAULT_STATE);

/** The frame's current settings; a change made on a phone arrives within seconds. */
export const useFrameSettings = () => useContext(SettingsContext);

/** Sits outside SleepProvider, so it keeps following changes while the frame is asleep. */
export function SettingsProvider({ initial, children }: { initial: Live<FrameState>; children: ReactNode }) {
  const [{ data }] = useLive<FrameState>("settings", initial);
  return <SettingsContext value={data ?? DEFAULT_STATE}>{children}</SettingsContext>;
}
