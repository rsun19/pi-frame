import { ACCESS_KEY_HEADER } from "@/lib/access";

/** Calls a manage API with the QR code's key; throws the server's message on failure. */
export async function manageRequest<T = unknown>(path: string, accessKey: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  headers.set(ACCESS_KEY_HEADER, accessKey);
  const response = await fetch(path, { ...init, headers });
  const body = (await response.json().catch(() => null)) as (T & { error?: string }) | null;
  if (!response.ok) throw new Error(body?.error ?? `Request failed (${response.status})`);
  return body as T;
}

export const errorMessage = (error: unknown) => (error instanceof Error ? error.message : String(error));
