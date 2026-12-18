import { apiResponse, assertAccess } from "@/lib/server/api";
import { removeCalendar } from "@/lib/server/calendar";

export function DELETE(request: Request, { params }: RouteContext<"/api/calendars/[id]">) {
  return apiResponse(async () => {
    assertAccess(request);
    return Response.json(await removeCalendar((await params).id));
  });
}
