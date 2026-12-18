import "server-only";
import { REFRESH_MS } from "@/lib/live";
import type { Weather } from "@/lib/types";
import { getConfig } from "./config";
import { fetchJson } from "./http";
import { liveSource } from "./live-source";

const HOURS_SHOWN = 12;
const SECOND = 1000;

type OpenMeteoResponse = {
  current: {
    temperature_2m: number;
    apparent_temperature: number;
    relative_humidity_2m: number;
    wind_speed_10m: number;
    weather_code: number;
    is_day: number;
  };
  hourly: {
    time: number[];
    temperature_2m: number[];
    precipitation_probability: number[];
    weather_code: number[];
    is_day: number[];
  };
  daily: {
    time: number[];
    temperature_2m_max: number[];
    temperature_2m_min: number[];
    precipitation_probability_max: number[];
    weather_code: number[];
  };
};

async function loadWeather(): Promise<Weather> {
  const config = getConfig();
  const imperial = config.UNITS === "imperial";
  const url = new URL("https://api.open-meteo.com/v1/forecast");
  url.search = new URLSearchParams({
    latitude: String(config.LATITUDE),
    longitude: String(config.LONGITUDE),
    timezone: config.TIME_ZONE,
    timeformat: "unixtime",
    forecast_days: "7",
    temperature_unit: imperial ? "fahrenheit" : "celsius",
    wind_speed_unit: imperial ? "mph" : "kmh",
    current: "temperature_2m,apparent_temperature,relative_humidity_2m,wind_speed_10m,weather_code,is_day",
    hourly: "temperature_2m,precipitation_probability,weather_code,is_day",
    daily: "temperature_2m_max,temperature_2m_min,precipitation_probability_max,weather_code",
  }).toString();

  const { current, hourly, daily } = await fetchJson<OpenMeteoResponse>(url);
  const startOfHour = Date.now() - (Date.now() % (60 * 60 * SECOND));

  return {
    units: { temperature: imperial ? "°F" : "°C", wind: imperial ? "mph" : "km/h" },
    current: {
      temperature: current.temperature_2m,
      feelsLike: current.apparent_temperature,
      humidity: current.relative_humidity_2m,
      windSpeed: current.wind_speed_10m,
      code: current.weather_code,
      isDay: current.is_day === 1,
    },
    hourly: hourly.time
      .map((time, i) => ({
        time: time * SECOND,
        temperature: hourly.temperature_2m[i],
        precipitationChance: hourly.precipitation_probability[i] ?? 0,
        code: hourly.weather_code[i],
        isDay: hourly.is_day[i] === 1,
      }))
      .filter((hour) => hour.time >= startOfHour)
      .slice(0, HOURS_SHOWN),
    daily: daily.time.map((time, i) => ({
      time: time * SECOND,
      high: daily.temperature_2m_max[i],
      low: daily.temperature_2m_min[i],
      precipitationChance: daily.precipitation_probability_max[i] ?? 0,
      code: daily.weather_code[i],
    })),
  };
}

export const getWeather = liveSource("weather", REFRESH_MS.weather, loadWeather);
