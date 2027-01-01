/**
 * A value that refreshes in the background. `data` keeps the last good value
 * when a refresh fails, so the screen shows stale data instead of an error.
 */
export type Live<T> = {
  data: T | null;
  fetchedAt: number | null;
  error: string | null;
};

/** Each source's API route. The kiosk polls these after the first server render. */
export const LIVE_ENDPOINTS = {
  weather: "/api/weather",
  transit: "/api/transit",
  calendar: "/api/calendar",
  photos: "/api/photos",
  settings: "/api/settings",
} as const;

const REFRESH_EVENT = "frame:refresh";

/** Refreshes everything on the page now, e.g. after changing something on the frame itself. */
export const refreshLive = () => window.dispatchEvent(new Event(REFRESH_EVENT));

export function onRefreshLive(refresh: () => void): () => void {
  window.addEventListener(REFRESH_EVENT, refresh);
  return () => window.removeEventListener(REFRESH_EVENT, refresh);
}

export type LiveSourceName = keyof typeof LIVE_ENDPOINTS;

/**
 * How often the page asks for each source. The server caches upstream answers for about as long,
 * so several open pages never hit the upstream APIs harder than one.
 */
export const REFRESH_MS: Record<LiveSourceName, number> = {
  weather: 5 * 60_000,
  // Six requests a minute; the MBTA allows 20 without a key.
  transit: 10_000,
  calendar: 5 * 60_000,
  // Local files, so these only cost the Pi a quick read.
  photos: 15_000,
  settings: 15_000,
};
