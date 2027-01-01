import "server-only";
import { connection } from "next/server";
import type { Live } from "@/lib/live";

type Entry = {
  value?: unknown;
  fetchedAt?: number;
  error?: string;
  nextRefreshAt: number;
  pending?: Promise<void>;
  /** Set by `invalidate` so a refresh already in flight doesn't count as fresh. */
  invalidatedAt?: number;
};

/**
 * Counted from when a refresh starts, and a little short, so a page polling at the same rate
 * always gets new data instead of just missing the expiry and waiting a whole extra round.
 */
const FRESH_SHARE = 0.9;

/** After a failure, retry sooner than the normal refresh interval. */
const RETRY_MS = 30_000;

// Kept on globalThis so dev-mode hot reloads don't drop the cache.
const store = ((globalThis as typeof globalThis & { __liveSources?: Map<string, Entry> }).__liveSources ??=
  new Map<string, Entry>());

/**
 * Wraps an upstream loader in an in-memory cache shared by every caller (page renders
 * and API routes alike). Concurrent callers share one in-flight request, and failures
 * keep the last good value. The returned function never throws.
 */
export function liveSource<T>(key: string, ttl: number | (() => number), load: () => Promise<T>): () => Promise<Live<T>> {
  return async () => {
    let entry = store.get(key);
    if (!entry) {
      entry = { nextRefreshAt: 0 };
      store.set(key, entry);
    }

    if (Date.now() >= entry.nextRefreshAt) {
      const current = entry;
      const startedAt = Date.now();
      const ttlMs = typeof ttl === "number" ? ttl : ttl();
      const schedule = (delayMs: number) => {
        current.nextRefreshAt = (current.invalidatedAt ?? 0) >= startedAt ? 0 : startedAt + delayMs * FRESH_SHARE;
      };
      current.pending ??= load()
        .then((value) => {
          current.value = value;
          current.fetchedAt = Date.now();
          current.error = undefined;
          schedule(ttlMs);
        })
        .catch((error: unknown) => {
          current.error = error instanceof Error ? error.message : String(error);
          schedule(Math.min(ttlMs, RETRY_MS));
          console.error(`[${key}] refresh failed:`, error);
        })
        .finally(() => {
          current.pending = undefined;
        });
      await current.pending;
    }

    return {
      data: (entry.value as T | undefined) ?? null,
      fetchedAt: entry.fetchedAt ?? null,
      error: entry.error ?? null,
    };
  };
}

/** Forces the next read of a source to refresh, e.g. after its settings change. */
export function invalidate(key: string): void {
  const entry = store.get(key);
  if (entry) {
    entry.nextRefreshAt = 0;
    entry.invalidatedAt = Date.now();
  }
}

/** A GET handler that serves a live source as JSON. */
export function liveRoute<T>(source: () => Promise<Live<T>>) {
  return async function GET() {
    await connection();
    return Response.json(await source(), { headers: { "Cache-Control": "no-store" } });
  };
}
