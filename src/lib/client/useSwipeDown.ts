"use client";
import { useEffect, useEffectEvent } from "react";

/** A swipe must start this close to the top edge… */
const EDGE_PX = 32;
/** …and travel at least this far down. */
const DISTANCE_PX = 60;

/** Calls `onSwipe` when a finger (or the mouse) is dragged down from the top edge of the screen. */
export function useSwipeDown(onSwipe: () => void, enabled: boolean): void {
  const swiped = useEffectEvent(onSwipe);

  useEffect(() => {
    if (!enabled) return;
    let start: { x: number; y: number } | null = null;

    const down = (event: PointerEvent) => {
      start = event.clientY <= EDGE_PX ? { x: event.clientX, y: event.clientY } : null;
    };
    const move = (event: PointerEvent) => {
      if (!start) return;
      const distance = event.clientY - start.y;
      if (distance < DISTANCE_PX || distance < Math.abs(event.clientX - start.x)) return;
      start = null;
      swiped();
    };
    const end = () => {
      start = null;
    };

    // Capture phase, so it works whichever card the swipe crosses.
    const listeners = { pointerdown: down, pointermove: move, pointerup: end, pointercancel: end };
    const types = Object.keys(listeners) as Array<keyof typeof listeners>;
    for (const type of types) window.addEventListener(type, listeners[type], { capture: true });
    return () => {
      for (const type of types) window.removeEventListener(type, listeners[type], { capture: true });
    };
  }, [enabled]);
}
