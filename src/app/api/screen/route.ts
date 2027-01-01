import { apiResponse, assertAccess } from "@/lib/server/api";
import { liveRoute } from "@/lib/server/live-source";
import { getScreen, saveScreen } from "@/lib/server/screen";

export const GET = liveRoute(getScreen);

export function PUT(request: Request) {
  return apiResponse(async () => {
    assertAccess(request);
    return Response.json(await saveScreen(await request.json().catch(() => null)));
  });
}
