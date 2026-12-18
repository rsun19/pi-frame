/** Data shapes shared by the server sources, API routes and client widgets. Times are epoch ms. */

export type Units = "imperial" | "metric";

export type Weather = {
  units: { temperature: string; wind: string };
  current: {
    temperature: number;
    feelsLike: number;
    humidity: number;
    windSpeed: number;
    code: number;
    isDay: boolean;
  };
  hourly: Array<{
    time: number;
    temperature: number;
    precipitationChance: number;
    code: number;
    isDay: boolean;
  }>;
  daily: Array<{
    time: number;
    high: number;
    low: number;
    precipitationChance: number;
    code: number;
  }>;
};

export type Departure = {
  id: string;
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
