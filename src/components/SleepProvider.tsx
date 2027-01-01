"use client";
import Box from "@mui/material/Box";
import Fade from "@mui/material/Fade";
import { createContext, type ReactNode, useContext, useEffect, useState } from "react";
import { useClock } from "@/components/ClockProvider";
import { useLive } from "@/lib/client/useLive";
import type { Live } from "@/lib/live";
import { isScreenOn, type ScreenSettings } from "@/lib/screen";

/** Outside a SleepProvider (e.g. the phone page) everything is always awake. */
const AwakeContext = createContext(true);

/** False while the frame is asleep: polling and the slideshow pause so the Pi idles. */
export const useAwake = () => useContext(AwakeContext);

type Props = { initial: Live<ScreenSettings>; children: ReactNode };

/**
 * Outside its scheduled hours the frame goes black. A tap wakes it for a few minutes, and only
 * wakes it: the black cover sits above everything and takes the whole tap, so nothing underneath
 * opens. On the Pi, the kiosk then powers the display off (see deploy/kiosk/screen-power).
 */
export function SleepProvider({ initial, children }: Props) {
  // This runs outside the context below, so schedule changes arrive even while asleep.
  const [{ data: screen }] = useLive<ScreenSettings>("screen", initial);
  const { now, timeZone } = useClock();
  const [lastTouch, setLastTouch] = useState(0);
  const awake = !screen || isScreenOn(screen, now, lastTouch, timeZone);

  useEffect(() => {
    // While asleep only the cover's click counts, so the whole tap (down, up, click) lands on it.
    if (!awake) return;
    const touched = () => setLastTouch(Date.now());
    // Capture phase, so taps inside dialogs and scrolling strips count too.
    window.addEventListener("pointerdown", touched, { capture: true });
    return () => window.removeEventListener("pointerdown", touched, { capture: true });
  }, [awake]);

  return (
    <AwakeContext value={awake}>
      {children}
      <Fade in={!awake} timeout={{ enter: 1500, exit: 200 }} unmountOnExit>
        <Box
          aria-label="Tap to wake"
          role="button"
          onClick={() => setLastTouch(Date.now())}
          sx={{ position: "fixed", inset: 0, bgcolor: "common.black", zIndex: (theme) => theme.zIndex.tooltip + 1 }}
        />
      </Fade>
    </AwakeContext>
  );
}
