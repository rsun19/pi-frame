"use client";
import { useCallback, useEffect, useState } from "react";
import { LIVE_ENDPOINTS, type Live, type LiveSourceName, REFRESH_MS } from "@/lib/live";

/**
 * Starts from the server-rendered value, then polls the source's API route.
 * A failed refresh keeps the last good data and records the error.
 */
export function useLive<T>(source: LiveSourceName, initial: Live<T>): [Live<T>, () => Promise<void>] {
  const [live, setLive] = useState(initial);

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
    const timer = setInterval(refresh, REFRESH_MS[source]);
    return () => clearInterval(timer);
  }, [refresh, source]);

  return [live, refresh];
}
