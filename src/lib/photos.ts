/** Photo helpers shared by the kiosk, the upload page and the API. */

export type PhotoVariant = "full" | "thumb";

/** Uploads are resized in the browser, so the Pi only stores and serves files. */
export const PHOTO_SIZES: Record<PhotoVariant, { maxEdge: number; quality: number; maxBytes: number }> = {
  full: { maxEdge: 1920, quality: 0.85, maxBytes: 8 * 1024 * 1024 },
  thumb: { maxEdge: 480, quality: 0.75, maxBytes: 1024 * 1024 },
};

export function photoUrl(id: string, variant: PhotoVariant = "full"): string {
  return variant === "thumb" ? `/api/photos/${id}?variant=thumb` : `/api/photos/${id}`;
}

/** Fisher–Yates shuffle that returns a new array. */
export function shuffle<T>(items: readonly T[]): T[] {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

/** What `DELETE /api/photos` answers: photos already gone or that failed are skipped. */
export type DeleteResult = { deleted: number; skipped: number };
