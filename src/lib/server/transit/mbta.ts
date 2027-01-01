import "server-only";
import type { Departure, TransitMode } from "@/lib/types";
import type { Config } from "../config";
import { fetchJson } from "../http";

/** Minimal JSON:API shapes for https://api-v3.mbta.com/predictions. */
type Ref = { id: string; type: string };
type Resource<A, R = Record<string, { data: Ref | null }>> = Ref & { attributes: A; relationships: R };

type Prediction = Resource<
  { departure_time: string | null; schedule_relationship: string | null },
  { route: { data: Ref }; trip: { data: Ref } }
>;
type Route = Resource<{ type: number; short_name: string; long_name: string; color: string; text_color: string }>;
type Trip = Resource<{ headsign: string }>;

type PredictionsResponse = { data: Prediction[]; included?: Array<Route | Trip> };

const SKIPPED = new Set(["CANCELLED", "SKIPPED"]);
/** GTFS route types: light rail and subway, then bus. Commuter rail and ferries count as trains. */
const MODES: Record<number, TransitMode> = { 0: "subway", 1: "subway", 3: "bus" };

export async function getMbtaDepartures(config: Config): Promise<Departure[]> {
  const url = new URL("https://api-v3.mbta.com/predictions");
  url.search = new URLSearchParams({
    "filter[stop]": config.MBTA_STOP_ID ?? "",
    "filter[route_type]": config.MBTA_ROUTE_TYPES.join(","),
    include: "route,trip",
    "fields[prediction]": "departure_time,schedule_relationship",
    "fields[route]": "type,short_name,long_name,color,text_color",
    "fields[trip]": "headsign",
  }).toString();

  const response = await fetchJson<PredictionsResponse>(url, {
    headers: config.MBTA_API_KEY ? { "x-api-key": config.MBTA_API_KEY } : undefined,
  });

  const included = new Map((response.included ?? []).map((item) => [`${item.type}:${item.id}`, item]));
  const lookup = <T extends Route | Trip>(ref: Ref) => included.get(`${ref.type}:${ref.id}`) as T | undefined;

  return response.data.flatMap((prediction): Departure[] => {
    const { departure_time, schedule_relationship } = prediction.attributes;
    // Predictions without a departure time are trips ending here.
    if (!departure_time || (schedule_relationship && SKIPPED.has(schedule_relationship))) return [];

    const route = lookup<Route>(prediction.relationships.route.data);
    const trip = lookup<Trip>(prediction.relationships.trip.data);
    if (!route) return [];

    return [
      {
        id: prediction.id,
        mode: MODES[route.attributes.type] ?? "train",
        routeId: route.id,
        routeName: route.attributes.short_name || route.attributes.long_name.replace(/ Line$/, ""),
        color: route.attributes.color,
        textColor: route.attributes.text_color,
        headsign: trip?.attributes.headsign ?? "",
        time: Date.parse(departure_time),
      },
    ];
  });
}
