/** Data shapes shared by the server sources, API routes and client widgets. Times are epoch ms. */

export type Units = "imperial" | "metric";

export type WeatherKind = "clear" | "partly" | "cloudy" | "fog" | "drizzle" | "rain" | "snow" | "storm";

export type Conditions = { kind: WeatherKind; label: string; isDay: boolean };

/** Precipitation and snowfall are amounts in `units.precipitation` (in or mm). */
type Precipitation = { precipitationChance: number; precipitation: number; snowfall: number };

export type HourForecast = Precipitation & { time: number; temperature: number; conditions: Conditions };

export type DayForecast = Precipitation & {
  /** `YYYY-MM-DD` in the frame's time zone. */
  day: string;
  high: number;
  low: number;
  conditions: Conditions;
};

export type WeatherAlert = {
  id: string;
  event: string;
  headline: string;
  severity: "Extreme" | "Severe" | "Moderate" | "Minor" | "Unknown";
  description: string;
  instruction: string | null;
  ends: number | null;
};

export type Weather = {
  location: string | null;
  units: { temperature: string; wind: string; precipitation: string };
  current: {
    temperature: number;
    feelsLike: number;
    humidity: number;
    windSpeed: number;
    conditions: Conditions;
    /** When the station reading was taken; null when the forecast stands in for it. */
    observedAt: number | null;
  };
  hourly: HourForecast[];
  daily: DayForecast[];
  alerts: WeatherAlert[];
};

/** Buses get a compact line on the card; subways, then other trains (and ferries), get full rows. */
export type TransitMode = "subway" | "train" | "bus";

export type Departure = {
  id: string;
  mode: TransitMode;
  routeId: string;
  routeName: string;
  /** Hex colors without `#`, as transit agencies publish them. */
  color: string;
  textColor: string;
  headsign: string;
  time: number;
};

export type TransitBoard = {
  station: string;
  departures: Departure[];
};

/** A calendar as shown on the manage page. Its secret address never leaves the server. */
export type CalendarSource = { id: string; name: string; host: string };

/** All-day events use `YYYY-MM-DD` day keys (end is exclusive) so they never shift across time zones. */
export type CalendarEvent = {
  id: string;
  title: string;
  location: string | null;
  calendar: number;
} & (
  | { allDay: true; startDay: string; endDay: string }
  | { allDay: false; start: number; end: number }
);
