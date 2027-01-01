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
 * How often each source is refreshed. The server caches upstream responses for this
 * long and the browser polls at the same rate, so polling never hits upstream APIs harder.
 */
export const REFRESH_MS: Record<LiveSourceName, number> = {
  weather: 10 * 60_000,
  transit: 20_000,
  calendar: 5 * 60_000,
  photos: 60_000,
  settings: 60_000,
};
