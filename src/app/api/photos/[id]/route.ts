import type { NextRequest } from "next/server";
import { apiResponse } from "@/lib/server/api";
import { readPhoto } from "@/lib/server/photos";

export function GET(request: NextRequest, { params }: RouteContext<"/api/photos/[id]">) {
  return apiResponse(async () => {
    const { id } = await params;
    const variant = request.nextUrl.searchParams.get("variant") === "thumb" ? "thumb" : "full";
    const image = await readPhoto(id, variant);
    return new Response(new Uint8Array(image), {
      headers: {
        "Content-Type": "image/jpeg",
        // A photo's ID never points at different bytes, so the device can keep it forever;
        // private keeps shared caches (a proxy, a CDN) from storing personal photos.
        "Cache-Control": "private, max-age=31536000, immutable",
      },
    });
  });
}
