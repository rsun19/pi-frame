import "server-only";
import type { WeatherKind } from "@/lib/types";

/** One entry of the NWS gridpoint `weather` series. */
export type Phenomenon = { coverage: string | null; weather: string | null; intensity: string | null };

/** Most severe first: when several apply, the first one wins. */
const SEVERITY: WeatherKind[] = ["storm", "snow", "rain", "drizzle", "fog", "cloudy", "partly", "clear"];

const PHENOMENA: Record<string, { kind: WeatherKind; label: string }> = {
  thunderstorms: { kind: "storm", label: "thunderstorms" },
  snow: { kind: "snow", label: "snow" },
  snow_showers: { kind: "snow", label: "snow showers" },
  blowing_snow: { kind: "snow", label: "blowing snow" },
  sleet: { kind: "snow", label: "sleet" },
  freezing_rain: { kind: "rain", label: "freezing rain" },
  rain: { kind: "rain", label: "rain" },
  rain_showers: { kind: "rain", label: "showers" },
  freezing_drizzle: { kind: "drizzle", label: "freezing drizzle" },
  drizzle: { kind: "drizzle", label: "drizzle" },
  fog: { kind: "fog", label: "fog" },
  freezing_fog: { kind: "fog", label: "freezing fog" },
  haze: { kind: "fog", label: "haze" },
  smoke: { kind: "fog", label: "smoke" },
};

const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

function describePhenomenon({ coverage, weather, intensity }: Phenomenon): { kind: WeatherKind; label: string } | null {
  const known = weather ? PHENOMENA[weather] : undefined;
  // "Slight chance" (under ~25%) is too unlikely to show as the hour's weather.
  if (!known || coverage === "slight_chance") return null;
  const name = intensity === "heavy" ? `heavy ${known.label}` : known.label;
  const label =
    coverage === "chance" ? `Chance of ${name}` : coverage === "likely" ? `${capitalize(name)} likely` : capitalize(name);
  return { kind: known.kind, label };
}

function describeSky(skyCover: number, isDay: boolean): { kind: WeatherKind; label: string } {
  if (skyCover <= 10) return { kind: "clear", label: isDay ? "Sunny" : "Clear" };
  if (skyCover <= 30) return { kind: "clear", label: isDay ? "Mostly sunny" : "Mostly clear" };
  if (skyCover <= 60) return { kind: "partly", label: "Partly cloudy" };
  if (skyCover <= 85) return { kind: "cloudy", label: "Mostly cloudy" };
  return { kind: "cloudy", label: "Cloudy" };
}

/** Rain, snow, storms or fog when forecast, otherwise how cloudy it is. */
export function describeConditions(phenomena: Phenomenon[], skyCover: number, isDay: boolean) {
  const weather = phenomena
    .map(describePhenomenon)
    .filter((item) => item !== null)
    .sort((a, b) => SEVERITY.indexOf(a.kind) - SEVERITY.indexOf(b.kind));
  return { ...(weather[0] ?? describeSky(skyCover, isDay)), isDay };
}

/** Maps a station's text ("Light Rain and Fog", "Partly Cloudy") to an icon kind. */
export function kindFromText(text: string): WeatherKind {
  const lower = text.toLowerCase();
  const rules: Array<[RegExp, WeatherKind]> = [
    [/thunder/, "storm"],
    [/snow|sleet|ice pellets|wintry/, "snow"],
    [/rain|shower/, "rain"],
    [/drizzle/, "drizzle"],
    [/fog|mist|haze|smoke/, "fog"],
    [/overcast|mostly cloudy|^cloudy/, "cloudy"],
    [/partly|scattered|few clouds/, "partly"],
  ];
  return rules.find(([pattern]) => pattern.test(lower))?.[1] ?? "clear";
}
