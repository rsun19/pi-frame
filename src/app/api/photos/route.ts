import { liveRoute } from "@/lib/server/live-source";
import { assertUploadAllowed, getPhotos, photoResponse, savePhoto } from "@/lib/server/photos";

export const GET = liveRoute(getPhotos);

export function POST(request: Request) {
  return photoResponse(async () => {
    assertUploadAllowed(request);
    const id = await savePhoto(await request.formData());
    return Response.json({ id }, { status: 201 });
  });
}
