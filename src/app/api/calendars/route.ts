import { apiResponse, assertAccess } from "@/lib/server/api";
import { addCalendar, listCalendars } from "@/lib/server/calendar";

export function GET(request: Request) {
  return apiResponse(async () => {
    assertAccess(request);
    return Response.json(await listCalendars());
  });
}

export function POST(request: Request) {
  return apiResponse(async () => {
    assertAccess(request);
    const body: unknown = await request.json().catch(() => null);
    return Response.json(await addCalendar(body), { status: 201 });
  });
}
