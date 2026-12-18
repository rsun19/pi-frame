"use client";
import Divider from "@mui/material/Divider";
import Grid from "@mui/material/Grid";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import { useLive } from "@/lib/client/useLive";
import type { Live } from "@/lib/live";
import type { Weather } from "@/lib/types";
import { describeWeather } from "@/lib/weather-codes";
import { useClock } from "../ClockProvider";
import { ExpandableCard } from "../ExpandableCard";
import { WeatherIcon } from "../WeatherIcon";

const degrees = (value: number) => `${Math.round(value)}°`;

export function WeatherWidget({ initial }: { initial: Live<Weather> }) {
  const [live] = useLive("weather", initial);
  const weather = live.data;

  return (
    <ExpandableCard live={live} expanded={weather && <WeatherDetails weather={weather} />}>
      <Stack direction="row" spacing={2} sx={{ height: 1, alignItems: "center", justifyContent: "space-between" }}>
        <ClockFace />
        {weather ? <CurrentConditions weather={weather} /> : <Typography color="text.secondary">No weather yet</Typography>}
      </Stack>
    </ExpandableCard>
  );
}

function ClockFace() {
  const { now, format } = useClock();
  return (
    <Stack sx={{ minWidth: 0 }}>
      <Typography variant="h1" component="p">
        {format(now, { hour: "numeric", minute: "2-digit" })}
      </Typography>
      <Typography variant="h4" component="p" color="text.secondary" noWrap>
        {format(now, { weekday: "long", month: "long", day: "numeric" })}
      </Typography>
    </Stack>
  );
}

function CurrentConditions({ weather }: { weather: Weather }) {
  const { current, daily } = weather;
  const today = daily[0];
  return (
    <Stack sx={{ alignItems: "flex-end", flexShrink: 0 }}>
      <Stack direction="row" spacing={1} sx={{ alignItems: "center" }}>
        <WeatherIcon code={current.code} isDay={current.isDay} sx={{ fontSize: 44 }} />
        <Typography variant="h2" component="p">
          {degrees(current.temperature)}
        </Typography>
      </Stack>
      <Typography color="text.secondary">
        {describeWeather(current.code).label}
        {today && ` · ${degrees(today.high)} / ${degrees(today.low)}`}
      </Typography>
    </Stack>
  );
}

function WeatherDetails({ weather }: { weather: Weather }) {
  const { format, now } = useClock();
  const { current, hourly, daily, units } = weather;

  return (
    <Stack spacing={3}>
      <Stack direction="row" spacing={3} sx={{ alignItems: "center" }}>
        <WeatherIcon code={current.code} isDay={current.isDay} sx={{ fontSize: 96 }} />
        <Stack>
          <Typography variant="h1" component="p">
            {degrees(current.temperature)}
          </Typography>
          <Typography variant="h4" component="p" color="text.secondary">
            {describeWeather(current.code).label}
          </Typography>
        </Stack>
        <Stack sx={{ ml: "auto", textAlign: "right" }}>
          <Typography>Feels like {degrees(current.feelsLike)}</Typography>
          <Typography>Humidity {Math.round(current.humidity)}%</Typography>
          <Typography>
            Wind {Math.round(current.windSpeed)} {units.wind}
          </Typography>
        </Stack>
      </Stack>

      <Divider />

      <Grid container columns={hourly.length} spacing={1}>
        {hourly.map((hour) => (
          <Grid key={hour.time} size={1}>
            <Stack sx={{ alignItems: "center" }} spacing={0.5}>
              <Typography variant="caption" color="text.secondary">
                {hour.time <= now ? "Now" : format(hour.time, { hour: "numeric" })}
              </Typography>
              <WeatherIcon code={hour.code} isDay={hour.isDay} />
              <Typography sx={{ fontWeight: 600 }}>{degrees(hour.temperature)}</Typography>
              <Typography variant="caption" color="info.light" sx={{ visibility: hour.precipitationChance ? "visible" : "hidden" }}>
                {hour.precipitationChance}%
              </Typography>
            </Stack>
          </Grid>
        ))}
      </Grid>

      <Divider />

      <Stack divider={<Divider flexItem />} spacing={1}>
        {daily.map((day, index) => (
          <Stack key={day.time} direction="row" spacing={2} sx={{ alignItems: "center" }}>
            <Typography sx={{ width: 96, fontWeight: 600 }}>
              {index === 0 ? "Today" : format(day.time, { weekday: "long" })}
            </Typography>
            <WeatherIcon code={day.code} />
            <Typography sx={{ flex: 1 }} color="text.secondary">
              {describeWeather(day.code).label}
            </Typography>
            <Typography color="info.light" sx={{ width: 48, textAlign: "right" }}>
              {day.precipitationChance ? `${day.precipitationChance}%` : ""}
            </Typography>
            <Typography sx={{ width: 96, textAlign: "right" }}>
              <strong>{degrees(day.high)}</strong> / {degrees(day.low)}
            </Typography>
          </Stack>
        ))}
      </Stack>
    </Stack>
  );
}
