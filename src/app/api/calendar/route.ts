import { getCalendar } from "@/lib/server/calendar";
import { liveRoute } from "@/lib/server/live-source";

export const GET = liveRoute(getCalendar);
