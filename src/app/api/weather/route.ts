import { liveRoute } from "@/lib/server/live-source";
import { getWeather } from "@/lib/server/weather";

export const GET = liveRoute(getWeather);
