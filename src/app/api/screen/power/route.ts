import type { NextRequest } from "next/server";
import { apiResponse } from "@/lib/server/api";
import { isDisplayPowered } from "@/lib/server/screen";

/** Answers `on` or `off` as plain text for the kiosk's shell script (deploy/kiosk/screen-power). */
export function GET(request: NextRequest) {
  return apiResponse(async () => {
    const idleSeconds = Number(request.nextUrl.searchParams.get("idle")) || 0;
    return new Response((await isDisplayPowered(idleSeconds * 1000)) ? "on" : "off", {
      headers: { "Cache-Control": "no-store" },
    });
  });
}
