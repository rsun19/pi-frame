import { apiResponse, assertAccess } from "@/lib/server/api";
import { liveRoute } from "@/lib/server/live-source";
import { getFrameState, saveFrameSettings } from "@/lib/server/settings";

export const GET = liveRoute(getFrameState);

export function PUT(request: Request) {
  return apiResponse(async () => {
    assertAccess(request);
    return Response.json(await saveFrameSettings(await request.json().catch(() => null)));
  });
}
