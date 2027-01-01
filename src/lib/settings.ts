import type { ScreenSettings } from "@/lib/screen";

/** Settings changed from the phone page or the frame's own panel, and followed by the dashboard. */
export type FrameSettings = {
  screen: ScreenSettings;
  slideshow: {
    /** How long each photo shows. */
    seconds: number;
  };
};

/** What the dashboard follows: the settings, plus whether someone turned the screen off by hand. */
export type FrameState = FrameSettings & {
  /** When the screen was turned off by hand; null once a tap on the frame has woken it. */
  sleptAt: number | null;
};

export const DEFAULT_SETTINGS: FrameSettings = {
  screen: { scheduled: true, onFrom: "07:00", onUntil: "23:00", wakeMinutes: 5 },
  slideshow: { seconds: 20 },
};

export const SLIDE_SECONDS = { min: 5, max: 3600 } as const;
