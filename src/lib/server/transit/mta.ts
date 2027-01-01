import "server-only";
import GtfsRealtimeBindings from "gtfs-realtime-bindings";
import type { Departure } from "@/lib/types";
import type { Config } from "../config";
import { fetchBytes } from "../http";

const { FeedMessage } = GtfsRealtimeBindings.transit_realtime;

const FEED_BASE = "https://api-endpoint.mta.info/Dataservice/mtagtfsfeeds/nyct%2Fgtfs";

/** Lines grouped by the realtime feed that carries them and their official colors. */
const LINE_GROUPS: Array<{ feed: string; lines: string[]; color: string; textColor: string }> = [
  { feed: "", lines: ["1", "2", "3"], color: "EE352E", textColor: "FFFFFF" },
  { feed: "", lines: ["4", "5", "6", "6X"], color: "00933C", textColor: "FFFFFF" },
  { feed: "", lines: ["7", "7X"], color: "B933AD", textColor: "FFFFFF" },
  { feed: "", lines: ["GS"], color: "808183", textColor: "FFFFFF" },
  { feed: "-ace", lines: ["A", "C", "E"], color: "0039A6", textColor: "FFFFFF" },
  { feed: "-ace", lines: ["H", "FS"], color: "808183", textColor: "FFFFFF" },
  { feed: "-bdfm", lines: ["B", "D", "F", "FX", "M"], color: "FF6319", textColor: "FFFFFF" },
  { feed: "-g", lines: ["G"], color: "6CBE45", textColor: "FFFFFF" },
  { feed: "-jz", lines: ["J", "Z"], color: "996633", textColor: "FFFFFF" },
  { feed: "-l", lines: ["L"], color: "A7A9AC", textColor: "FFFFFF" },
  { feed: "-nqrw", lines: ["N", "Q", "R", "W"], color: "FCCC0A", textColor: "000000" },
  { feed: "-si", lines: ["SI"], color: "0039A6", textColor: "FFFFFF" },
];

const LINES = new Map(LINE_GROUPS.flatMap((group) => group.lines.map((line) => [line, group] as const)));

/** NYC subway stop IDs end in N or S. The realtime feed has no headsigns, so use the direction. */
const DIRECTION_LABELS: Record<string, string> = { N: "Uptown", S: "Downtown" };

export async function getMtaDepartures(config: Config): Promise<Departure[]> {
  const routes = new Set(config.MTA_ROUTES);
  const stops = new Set(config.MTA_STOP_IDS);

  const unknown = config.MTA_ROUTES.filter((route) => !LINES.has(route));
  if (unknown.length) throw new Error(`Unknown MTA lines: ${unknown.join(", ")}`);

  const feeds = new Set(config.MTA_ROUTES.map((route) => LINES.get(route)!.feed));
  const messages = await Promise.all(
    [...feeds].map(async (feed) => FeedMessage.decode(await fetchBytes(FEED_BASE + feed))),
  );

  return messages.flatMap((message) =>
    message.entity.flatMap((entity): Departure[] => {
      const update = entity.tripUpdate;
      const routeId = update?.trip.routeId ?? "";
      if (!update || !routes.has(routeId)) return [];
      const line = LINES.get(routeId)!;

      return (update.stopTimeUpdate ?? []).flatMap((stopTime): Departure[] => {
        const stopId = stopTime.stopId ?? "";
        const direction = stopId.slice(-1);
        const time = Number(stopTime.departure?.time ?? stopTime.arrival?.time ?? 0);
        if (!stops.has(stopId.slice(0, -1)) || !time) return [];

        return [
          {
            mode: "subway",
            id: `${update.trip.tripId}:${stopId}`,
            routeId,
            routeName: routeId.replace(/X$/, ""),
            color: line.color,
            textColor: line.textColor,
            headsign: DIRECTION_LABELS[direction] ?? direction,
            time: time * 1000,
          },
        ];
      });
    }),
  );
}
