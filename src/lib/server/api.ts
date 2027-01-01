import "server-only";
import { timingSafeEqual } from "node:crypto";
import QRCode from "qrcode";
import { ACCESS_KEY_HEADER, MANAGE_PATH } from "@/lib/access";
import { getConfig } from "./config";

/** An error whose message is safe to show on the manage page. */
export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

/** Runs an API handler, turning thrown errors into JSON `{ error }` responses. */
export async function apiResponse(handler: () => Promise<Response>): Promise<Response> {
  try {
    return await handler();
  } catch (error) {
    if (error instanceof ApiError) return Response.json({ error: error.message }, { status: error.status });
    console.error("[api]", error);
    return Response.json({ error: "Something went wrong" }, { status: 500 });
  }
}

export function isAccessKeyValid(key: string | null | undefined): boolean {
  const expected = getConfig().ACCESS_KEY;
  if (!expected) return true;
  if (!key) return false;
  const a = Buffer.from(key);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

/** Changes (uploads, deletions, calendars) need the key from the QR code. */
export function assertAccess(request: Request): void {
  if (!isAccessKeyValid(request.headers.get(ACCESS_KEY_HEADER))) {
    throw new ApiError("Scan the QR code on the frame to make changes", 401);
  }
}

/** The manage page's address, with the key, and a QR code for it as an SVG data URI. */
export async function getManageQrCode(): Promise<{ url: string; image: string }> {
  const { PUBLIC_URL, ACCESS_KEY } = getConfig();
  const url = new URL(MANAGE_PATH, PUBLIC_URL);
  if (ACCESS_KEY) url.searchParams.set("key", ACCESS_KEY);
  const svg = await QRCode.toString(url.toString(), { type: "svg", margin: 1, errorCorrectionLevel: "M" });
  return { url: url.toString(), image: `data:image/svg+xml;utf8,${encodeURIComponent(svg)}` };
}
