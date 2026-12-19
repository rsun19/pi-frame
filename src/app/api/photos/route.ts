import { apiResponse, assertAccess } from "@/lib/server/api";
import { liveRoute } from "@/lib/server/live-source";
import { deletePhotos, getPhotos, savePhoto } from "@/lib/server/photos";

export const GET = liveRoute(getPhotos);

export function POST(request: Request) {
  return apiResponse(async () => {
    assertAccess(request);
    const id = await savePhoto(await request.formData());
    return Response.json({ id }, { status: 201 });
  });
}

export function DELETE(request: Request) {
  return apiResponse(async () => {
    assertAccess(request);
    const deleted = await deletePhotos(await request.json().catch(() => null));
    return Response.json({ deleted });
  });
}
