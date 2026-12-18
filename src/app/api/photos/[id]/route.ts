import type { NextRequest } from "next/server";
import { apiResponse, assertAccess } from "@/lib/server/api";
import { deletePhoto, readPhoto } from "@/lib/server/photos";

export function GET(request: NextRequest, { params }: RouteContext<"/api/photos/[id]">) {
  return apiResponse(async () => {
    const { id } = await params;
    const variant = request.nextUrl.searchParams.get("variant") === "thumb" ? "thumb" : "full";
    const image = await readPhoto(id, variant);
    return new Response(new Uint8Array(image), {
      headers: {
        "Content-Type": "image/jpeg",
        // A photo's ID never points at different bytes, so browsers can keep it forever.
        "Cache-Control": "public, max-age=31536000, immutable",
      },
    });
  });
}

export function DELETE(request: NextRequest, { params }: RouteContext<"/api/photos/[id]">) {
  return apiResponse(async () => {
    assertAccess(request);
    await deletePhoto((await params).id);
    return new Response(null, { status: 204 });
  });
}
