"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { useAwake } from "@/components/SleepProvider";
import { LIVE_ENDPOINTS, type Live, type LiveSourceName, onRefreshLive, REFRESH_MS } from "@/lib/live";

/**
 * Starts from the server-rendered value, then polls the source's API route.
 * A failed refresh keeps the last good data and records the error. Polling pauses while the
 * frame is asleep and catches up the moment it wakes.
 */
export function useLive<T>(source: LiveSourceName, initial: Live<T>): [Live<T>, () => Promise<void>] {
  const [live, setLive] = useState(initial);
  const awake = useAwake();
  const slept = useRef(false);

  const refresh = useCallback(async () => {
    try {
      const response = await fetch(LIVE_ENDPOINTS[source], { cache: "no-store" });
      if (!response.ok) throw new Error(`Server responded ${response.status}`);
      const next = (await response.json()) as Live<T>;
      setLive((previous) => (next.data === null ? { ...previous, error: next.error } : next));
    } catch (error) {
      setLive((previous) => ({ ...previous, error: error instanceof Error ? error.message : String(error) }));
    }
  }, [source]);

  useEffect(() => {
    if (!awake) {
      slept.current = true;
      return;
    }
    if (slept.current) {
      slept.current = false;
      void refresh();
    }
    const timer = setInterval(refresh, REFRESH_MS[source]);
    const stopListening = onRefreshLive(refresh);
    return () => {
      clearInterval(timer);
      stopListening();
    };
  }, [awake, refresh, source]);

  return [live, refresh];
}
