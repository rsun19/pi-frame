"use client";
import { useEffect, useReducer, useState } from "react";
import { useAwake } from "@/components/SleepProvider";
import { shuffle } from "@/lib/photos";

type Show = { order: string[]; index: number };

/**
 * Brings the play order in line with the current photo list. New uploads play next,
 * so a photo added from a phone shows up within one slide; deleted photos drop out.
 */
function sync(show: Show, photos: string[]): Show {
  const available = new Set(photos);
  const known = new Set(show.order);
  const kept = show.order.filter((id) => available.has(id));
  const added = shuffle(photos.filter((id) => !known.has(id)));
  if (!added.length && kept.length === show.order.length) return show;

  const current = show.order[show.index];
  if (current && available.has(current)) {
    const at = kept.indexOf(current);
    return { order: [...kept.slice(0, at + 1), ...added, ...kept.slice(at + 1)], index: at };
  }
  // The current photo was deleted: continue with whatever now sits in its place.
  const at = show.order.slice(0, show.index).filter((id) => available.has(id)).length;
  const order = [...kept.slice(0, at), ...added, ...kept.slice(at)];
  return { order, index: at < order.length ? at : 0 };
}

/** Moves to the next photo, reshuffling at the end without repeating the last photo. */
function advance(show: Show): Show {
  if (show.index + 1 < show.order.length) return { ...show, index: show.index + 1 };
  const order = shuffle(show.order);
  if (order.length > 1 && order[0] === show.order[show.index]) [order[0], order[1]] = [order[1], order[0]];
  return { order, index: 0 };
}

type Action = { type: "sync"; photos: string[] } | { type: "advance" };

function reducer(show: Show, action: Action): Show {
  return action.type === "sync" ? sync(show, action.photos) : advance(show);
}

/** Returns the photo to show now. `photos` should arrive already shuffled from the server. */
export function useSlideshow(photos: string[], intervalMs: number): string | undefined {
  const [show, dispatch] = useReducer(reducer, { order: photos, index: 0 });
  const [syncedPhotos, setSyncedPhotos] = useState(photos);

  // Adjust state while rendering when the list changes (React's recommended alternative to an effect).
  if (photos !== syncedPhotos) {
    setSyncedPhotos(photos);
    dispatch({ type: "sync", photos });
  }

  const awake = useAwake();
  const playing = awake && show.order.length > 1;
  useEffect(() => {
    if (!playing) return;
    const timer = setInterval(() => dispatch({ type: "advance" }), intervalMs);
    return () => clearInterval(timer);
  }, [playing, intervalMs]);

  return show.order[show.index];
}
