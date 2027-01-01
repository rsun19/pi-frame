import "server-only";
import { REFRESH_MS } from "@/lib/live";
import type { Departure, TransitBoard } from "@/lib/types";
import { type Config, getConfig } from "../config";
import { liveSource } from "../live-source";
import { getMbtaDepartures } from "./mbta";
import { getMtaDepartures } from "./mta";

/** Moving cities means changing TRANSIT_PROVIDER and the stop settings, nothing else. */
const providers: Record<Config["TRANSIT_PROVIDER"], (config: Config) => Promise<Departure[]>> = {
  mbta: getMbtaDepartures,
  mta: getMtaDepartures,
};

/** The MTA rebuilds its feeds every 30 seconds, and decoding them is real work for the Pi. */
const MTA_REFRESH_MS = 30_000;

const MAX_DEPARTURES = 60;

async function loadTransit(): Promise<TransitBoard> {
  const config = getConfig();
  const departures = await providers[config.TRANSIT_PROVIDER](config);
  const now = Date.now();
  return {
    station: config.STATION_NAME,
    departures: departures
      .filter((departure) => departure.time >= now)
      .sort((a, b) => a.time - b.time)
      .slice(0, MAX_DEPARTURES),
  };
}

export const getTransit = liveSource(
  "transit",
  () => (getConfig().TRANSIT_PROVIDER === "mta" ? MTA_REFRESH_MS : REFRESH_MS.transit),
  loadTransit,
);
