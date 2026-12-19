"use client";
import Box from "@mui/material/Box";
import Fade from "@mui/material/Fade";
import { createContext, type ReactNode, useCallback, useContext, useEffect, useRef, useState } from "react";

/** Outside a SleepProvider (e.g. the phone page) everything is always awake. */
const AwakeContext = createContext(true);

/** False while the frame is asleep: polling and the slideshow pause so the Pi idles. */
export const useAwake = () => useContext(AwakeContext);

type Props = {
  /** Time without a touch before sleeping; 0 never sleeps. */
  sleepAfterMs: number;
  children: ReactNode;
};

/**
 * After a while without a touch the frame goes black, like a phone. The next tap only wakes it:
 * the black screen sits above everything and takes the whole tap, so nothing underneath opens.
 * On the Pi, the kiosk turns the display off a few seconds after this (see deploy/kiosk/autostart).
 */
export function SleepProvider({ sleepAfterMs, children }: Props) {
  const [awake, setAwake] = useState(true);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const scheduleSleep = useCallback(() => {
    clearTimeout(timer.current);
    if (sleepAfterMs > 0) timer.current = setTimeout(() => setAwake(false), sleepAfterMs);
  }, [sleepAfterMs]);

  useEffect(() => {
    scheduleSleep();
    // Capture phase, so taps inside dialogs and scrolling strips count too.
    window.addEventListener("pointerdown", scheduleSleep, { capture: true });
    return () => {
      window.removeEventListener("pointerdown", scheduleSleep, { capture: true });
      clearTimeout(timer.current);
    };
  }, [scheduleSleep]);

  return (
    <AwakeContext value={awake}>
      {children}
      <Fade in={!awake} timeout={{ enter: 1500, exit: 200 }} unmountOnExit>
        <Box
          aria-label="Tap to wake"
          role="button"
          // Wake on click, not pointerdown, so the whole tap (down, up, click) lands here.
          onClick={() => setAwake(true)}
          sx={{ position: "fixed", inset: 0, bgcolor: "common.black", zIndex: (theme) => theme.zIndex.tooltip + 1 }}
        />
      </Fade>
    </AwakeContext>
  );
}
