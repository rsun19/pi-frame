import "server-only";

const TIMEOUT_MS = 10_000;

async function request(url: string | URL, init?: RequestInit): Promise<Response> {
  const response = await fetch(url, { ...init, cache: "no-store", signal: AbortSignal.timeout(TIMEOUT_MS) });
  if (!response.ok) {
    throw new Error(`${new URL(url).host} responded ${response.status} ${response.statusText}`);
  }
  return response;
}

export async function fetchJson<T>(url: string | URL, init?: RequestInit): Promise<T> {
  return (await request(url, init)).json() as Promise<T>;
}

export async function fetchText(url: string | URL, init?: RequestInit): Promise<string> {
  return (await request(url, init)).text();
}

export async function fetchBytes(url: string | URL, init?: RequestInit): Promise<Uint8Array> {
  return new Uint8Array(await (await request(url, init)).arrayBuffer());
}
