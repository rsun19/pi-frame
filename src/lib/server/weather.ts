import "server-only";
import { dayKey, formatter } from "@/lib/dates";
import { REFRESH_MS } from "@/lib/live";
import type { Conditions, DayForecast, HourForecast, Weather, WeatherAlert } from "@/lib/types";
import { getConfig } from "./config";
import { fetchJson } from "./http";
import { liveSource } from "./live-source";
import { isDaylight } from "./sun";
import { describeConditions, kindFromText, type Phenomenon } from "./weather-conditions";

/**
 * Weather from the National Weather Service (api.weather.gov): free, keyless and run by NOAA.
 * The raw forecast grid gives numbers (temperature, precipitation chance and amounts, cloud
 * cover) as time ranges; they're turned into hourly and daily forecasts here.
 */

const API = "https://api.weather.gov";
const HOUR = 3_600_000;
const HOURS_SHOWN = 24;
const DAYS_SHOWN = 7;
/** Station readings older than this are ignored in favor of the forecast. */
const OBSERVATION_MAX_AGE = 90 * 60_000;
/** A day's precipitation shows in its summary once a chance reaches this. */
const DAILY_PRECIPITATION_THRESHOLD = 30;
/** Hours (local, 24h clock) used for a day's sky summary. */
const DAYTIME = { from: 7, to: 19 };

type Value<T> = { validTime: string; value: T };
type Series = { uom: string; values: Value<number | null>[] };
const SERIES = [
  "temperature",
  "apparentTemperature",
  "relativeHumidity",
  "skyCover",
  "windSpeed",
  "probabilityOfPrecipitation",
  "quantitativePrecipitation",
  "snowfallAmount",
] as const;
type SeriesName = (typeof SERIES)[number];
type Grid = Record<SeriesName, Series> & { weather: { values: Value<Phenomenon[]>[] } };

type Measurement = { unitCode: string; value: number | null };
type Observation = {
  timestamp: string;
  textDescription: string | null;
  temperature: Measurement;
  windChill: Measurement;
  heatIndex: Measurement;
  relativeHumidity: Measurement;
  windSpeed: Measurement;
};

type AlertProperties = {
  id: string;
  event: string;
  headline: string | null;
  severity: string;
  description: string | null;
  instruction: string | null;
  ends: string | null;
  expires: string | null;
};

const SEVERITIES: WeatherAlert["severity"][] = ["Extreme", "Severe", "Moderate", "Minor", "Unknown"];

function nws<T>(pathOrUrl: string): Promise<T> {
  return fetchJson<T>(pathOrUrl.startsWith("http") ? pathOrUrl : API + pathOrUrl, {
    headers: { "User-Agent": getConfig().NWS_USER_AGENT, Accept: "application/geo+json" },
  });
}

// ---- Units ----------------------------------------------------------------

const TO_IMPERIAL: Record<string, (value: number) => number> = {
  "wmoUnit:degC": (celsius) => (celsius * 9) / 5 + 32,
  "wmoUnit:km_h-1": (kmh) => kmh / 1.609344,
  "wmoUnit:mm": (mm) => mm / 25.4,
};

function convert(value: number, unit: string): number {
  return getConfig().UNITS === "imperial" ? (TO_IMPERIAL[unit]?.(value) ?? value) : value;
}

// ---- Time ranges ----------------------------------------------------------

type Interval<T> = { start: number; end: number; value: T };

const DURATION = /^P(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?)?$/;

/** Parses NWS `validTime` values like `2026-12-18T03:00:00+00:00/PT4H`. */
function toIntervals<T>(values: Value<T>[]): Interval<T>[] {
  return values.map(({ validTime, value }) => {
    const [start, duration] = validTime.split("/");
    const [, days = "0", hours = "0", minutes = "0"] = DURATION.exec(duration) ?? [];
    const startMs = Date.parse(start);
    const lengthMs = ((Number(days) * 24 + Number(hours)) * 60 + Number(minutes)) * 60_000;
    return { start: startMs, end: startMs + lengthMs, value };
  });
}

function find<T>(intervals: Interval<T>[], time: number): Interval<T> | undefined {
  return intervals.find((interval) => time >= interval.start && time < interval.end);
}

/** Reads one grid series hour by hour, in display units. */
function reader(series: Series) {
  const intervals = toIntervals(series.values);
  return {
    /** The value in effect during the hour starting at `time`. */
    at(time: number): number | undefined {
      const value = find(intervals, time)?.value;
      return value == null ? undefined : convert(value, series.uom);
    },
    /** For totals like rainfall: the hour's share of its range's amount. */
    amountAt(time: number): number {
      const interval = find(intervals, time);
      if (interval?.value == null) return 0;
      return (convert(interval.value, series.uom) * HOUR) / (interval.end - interval.start);
    },
  };
}

// ---- Forecast -------------------------------------------------------------

type Hour = HourForecast & { feelsLike: number; humidity: number; windSpeed: number; skyCover: number };

function buildHours(grid: Grid, from: number, count: number): Hour[] {
  const { LATITUDE, LONGITUDE } = getConfig();
  const series = Object.fromEntries(SERIES.map((name) => [name, reader(grid[name])])) as Record<
    SeriesName,
    ReturnType<typeof reader>
  >;
  const weather = toIntervals(grid.weather.values);

  return Array.from({ length: count }, (_, i) => from + i * HOUR).flatMap((time): Hour[] => {
    const temperature = series.temperature.at(time);
    if (temperature === undefined) return [];
    const skyCover = series.skyCover.at(time) ?? 0;
    const isDay = isDaylight(time + HOUR / 2, LATITUDE, LONGITUDE);
    return [
      {
        time,
        temperature,
        feelsLike: series.apparentTemperature.at(time) ?? temperature,
        humidity: series.relativeHumidity.at(time) ?? 0,
        windSpeed: series.windSpeed.at(time) ?? 0,
        skyCover,
        precipitationChance: series.probabilityOfPrecipitation.at(time) ?? 0,
        precipitation: series.quantitativePrecipitation.amountAt(time),
        snowfall: series.snowfallAmount.amountAt(time),
        conditions: describeConditions(find(weather, time)?.value ?? [], skyCover, isDay),
      },
    ];
  });
}

const PRECIPITATION_KINDS = new Set(["storm", "snow", "rain", "drizzle"]);

/** A day's weather is its likeliest precipitation, or else its daytime sky. */
function summarizeDay(hours: Hour[]): Conditions {
  const wettest = hours
    .filter((hour) => PRECIPITATION_KINDS.has(hour.conditions.kind))
    .sort((a, b) => b.precipitationChance - a.precipitationChance)[0];
  if (wettest && wettest.precipitationChance >= DAILY_PRECIPITATION_THRESHOLD) {
    return { ...wettest.conditions, isDay: true };
  }
  const hourOf = formatter("en-US", { timeZone: getConfig().TIME_ZONE, hour: "numeric", hourCycle: "h23" });
  const daytime = hours.filter((hour) => {
    const localHour = Number(hourOf.format(hour.time));
    return localHour >= DAYTIME.from && localHour < DAYTIME.to;
  });
  const sample = daytime.length ? daytime : hours;
  const skyCover = sample.reduce((sum, hour) => sum + hour.skyCover, 0) / sample.length;
  return describeConditions([], skyCover, true);
}

function buildDays(hours: Hour[], today: string): DayForecast[] {
  const { TIME_ZONE } = getConfig();
  const byDay = new Map<string, Hour[]>();
  for (const hour of hours) {
    const day = dayKey(hour.time, TIME_ZONE);
    byDay.set(day, [...(byDay.get(day) ?? []), hour]);
  }
  return [...byDay.entries()]
    .filter(([day]) => day >= today)
    .slice(0, DAYS_SHOWN)
    .map(([day, dayHours]) => ({
      day,
      high: Math.max(...dayHours.map((hour) => hour.temperature)),
      low: Math.min(...dayHours.map((hour) => hour.temperature)),
      precipitationChance: Math.max(...dayHours.map((hour) => hour.precipitationChance)),
      precipitation: dayHours.reduce((sum, hour) => sum + hour.precipitation, 0),
      snowfall: dayHours.reduce((sum, hour) => sum + hour.snowfall, 0),
      conditions: summarizeDay(dayHours),
    }));
}

/** Prefers the nearest station's recent reading; falls back to the forecast for this hour. */
function currentConditions(observation: Observation | null, hour: Hour): Weather["current"] {
  const observedAt = observation ? Date.parse(observation.timestamp) : 0;
  const reading = (m: Measurement | undefined) => (m?.value == null ? undefined : convert(m.value, m.unitCode));
  const temperature = reading(observation?.temperature);

  if (!observation || temperature === undefined || Date.now() - observedAt > OBSERVATION_MAX_AGE) {
    const { temperature: forecast, feelsLike, humidity, windSpeed, conditions } = hour;
    return { temperature: forecast, feelsLike, humidity, windSpeed, conditions, observedAt: null };
  }

  const text = observation.textDescription;
  return {
    temperature,
    feelsLike: reading(observation.windChill) ?? reading(observation.heatIndex) ?? temperature,
    humidity: observation.relativeHumidity.value ?? hour.humidity,
    windSpeed: reading(observation.windSpeed) ?? hour.windSpeed,
    conditions: text ? { kind: kindFromText(text), label: text, isDay: hour.conditions.isDay } : hour.conditions,
    observedAt,
  };
}

// ---- Requests -------------------------------------------------------------

type Location = { gridUrl: string; station: string | null };
let located: { key: string; promise: Promise<Location> } | undefined;

/** A location's forecast grid and nearest station don't change, so look them up once. */
function locate(point: string): Promise<Location> {
  if (located?.key !== point) {
    const promise = (async () => {
      const { properties } = await nws<{ properties: { forecastGridData: string; observationStations: string } }>(
        `/points/${point}`,
      );
      const stations = await nws<{ features: Array<{ properties: { stationIdentifier: string } }> }>(
        properties.observationStations,
      );
      return { gridUrl: properties.forecastGridData, station: stations.features[0]?.properties.stationIdentifier ?? null };
    })();
    // Don't remember a failed lookup.
    promise.catch(() => {
      if (located?.promise === promise) located = undefined;
    });
    located = { key: point, promise };
  }
  return located.promise;
}

async function loadAlerts(point: string): Promise<WeatherAlert[]> {
  const { features } = await nws<{ features: Array<{ properties: AlertProperties }> }>(`/alerts/active?point=${point}`);
  return features
    .map(({ properties: alert }) => {
      const ends = alert.ends ?? alert.expires;
      return {
        id: alert.id,
        event: alert.event,
        headline: alert.headline ?? alert.event,
        severity: SEVERITIES.find((severity) => severity === alert.severity) ?? "Unknown",
        description: alert.description ?? "",
        instruction: alert.instruction,
        ends: ends ? Date.parse(ends) : null,
      };
    })
    .sort((a, b) => SEVERITIES.indexOf(a.severity) - SEVERITIES.indexOf(b.severity));
}

/** Optional parts of the weather: a failure is logged and leaves the rest of the forecast intact. */
function optional<T>(name: string, fallback: T, promise: Promise<T>): Promise<T> {
  return promise.catch((error: unknown) => {
    console.error(`[weather] ${name} unavailable:`, error);
    return fallback;
  });
}

async function loadWeather(): Promise<Weather> {
  const config = getConfig();
  const imperial = config.UNITS === "imperial";
  // weather.gov only accepts up to four decimal places.
  const point = `${config.LATITUDE.toFixed(4)},${config.LONGITUDE.toFixed(4)}`;
  const { gridUrl, station } = await locate(point);

  const [grid, observation, alerts] = await Promise.all([
    nws<{ properties: Grid }>(gridUrl).then((response) => response.properties),
    station
      ? optional(
          "station reading",
          null,
          nws<{ properties: Observation }>(`/stations/${station}/observations/latest`).then((r) => r.properties),
        )
      : null,
    optional("alerts", [], loadAlerts(point)),
  ]);

  const thisHour = Date.now() - (Date.now() % HOUR);
  const today = dayKey(thisHour, config.TIME_ZONE);
  // Start a day back so today's high and low include hours that have already passed.
  const hours = buildHours(grid, thisHour - 24 * HOUR, (DAYS_SHOWN + 2) * 24);
  const upcoming = hours.filter((hour) => hour.time >= thisHour);
  if (!upcoming.length) throw new Error("The forecast has no data for the coming hours");

  return {
    location: config.LOCATION_NAME ?? null,
    units: { temperature: imperial ? "°F" : "°C", wind: imperial ? "mph" : "km/h", precipitation: imperial ? "in" : "mm" },
    current: currentConditions(observation, upcoming[0]),
    hourly: upcoming.slice(0, HOURS_SHOWN).map(({ time, temperature, precipitationChance, precipitation, snowfall, conditions }) => ({
      time,
      temperature,
      precipitationChance,
      precipitation,
      snowfall,
      conditions,
    })),
    daily: buildDays(hours, today),
    alerts,
  };
}

export const getWeather = liveSource("weather", REFRESH_MS.weather, loadWeather);
