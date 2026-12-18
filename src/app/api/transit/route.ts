import { liveRoute } from "@/lib/server/live-source";
import { getTransit } from "@/lib/server/transit";

export const GET = liveRoute(getTransit);
