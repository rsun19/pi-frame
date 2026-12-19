import "server-only";
import { z } from "zod";

const list = z.string().transform((value) =>
  value
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean),
);

const schema = z
  .object({
    TIME_ZONE: z.string().default("America/New_York"),
    LOCALE: z.string().default("en-US"),
    /** Address phones use to reach the frame, e.g. http://frame.local:3000 (encoded in the QR code). */
    PUBLIC_URL: z.url().default("http://localhost:3000"),
    /** Optional secret required to manage photos and calendars. It is included in the QR code. */
    ACCESS_KEY: z.string().min(8).optional(),
    /** Uploaded photos and settings changed from the manage page live here. */
    DATA_DIR: z.string().default("data"),

    /** Weather location (US only: forecasts and alerts come from the National Weather Service). */
    LATITUDE: z.coerce.number().min(-90).max(90),
    LONGITUDE: z.coerce.number().min(-180).max(180),
    LOCATION_NAME: z.string().optional(),
    UNITS: z.enum(["imperial", "metric"]).default("imperial"),
    /** weather.gov asks every app to identify itself; add contact details if you like. */
    NWS_USER_AGENT: z.string().default("pi-frame/1.0 (home dashboard)"),

    TRANSIT_PROVIDER: z.enum(["mbta", "mta"]).default("mbta"),
    STATION_NAME: z.string().default("Next trains"),
    MBTA_API_KEY: z.string().optional(),
    MBTA_STOP_ID: z.string().optional(),
    /** 0 = light rail, 1 = subway, 2 = commuter rail, 3 = bus, 4 = ferry. */
    MBTA_ROUTE_TYPES: list.default(["0", "1", "2", "3"]),
    /** Parent stop IDs from the MTA's static GTFS, without the N/S suffix, e.g. A27. */
    MTA_STOP_IDS: list.default([]),
    /** Lines to show, e.g. A,C,E. Each line's feed is fetched. */
    MTA_ROUTES: list.default([]),

    CALENDAR_DAYS: z.coerce.number().int().min(1).max(60).default(14),

    PHOTO_INTERVAL_SECONDS: z.coerce.number().int().min(5).default(20),
    /** Minutes without a touch before the screen sleeps; 0 keeps it on. The kiosk reads it too. */
    SCREEN_SLEEP_MINUTES: z.coerce.number().int().min(0).default(10),
  })
  .superRefine((env, ctx) => {
    if (env.TRANSIT_PROVIDER === "mbta" && !env.MBTA_STOP_ID) {
      ctx.addIssue({ code: "custom", path: ["MBTA_STOP_ID"], message: "Required when TRANSIT_PROVIDER=mbta" });
    }
    if (env.TRANSIT_PROVIDER === "mta" && (!env.MTA_STOP_IDS.length || !env.MTA_ROUTES.length)) {
      ctx.addIssue({
        code: "custom",
        path: ["MTA_STOP_IDS"],
        message: "MTA_STOP_IDS and MTA_ROUTES are required when TRANSIT_PROVIDER=mta",
      });
    }
  });

export type Config = z.infer<typeof schema>;

let config: Config | undefined;

/**
 * Reads the environment on first use rather than at import, so `next build` works
 * without the Pi's settings and the running server always uses its own env file.
 */
export function getConfig(): Config {
  if (!config) {
    // Treat empty values (`KEY=`) as unset so defaults apply.
    const env = Object.fromEntries(Object.entries(process.env).filter(([, value]) => value !== ""));
    const result = schema.safeParse(env);
    if (!result.success) {
      throw new Error(`Invalid configuration:\n${z.prettifyError(result.error)}`);
    }
    config = result.data;
  }
  return config;
}
