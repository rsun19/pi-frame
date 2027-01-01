"use client";
import ExpandMoreIcon from "@mui/icons-material/ExpandMore";
import WarningAmberIcon from "@mui/icons-material/WarningAmber";
import Accordion from "@mui/material/Accordion";
import AccordionDetails from "@mui/material/AccordionDetails";
import AccordionSummary from "@mui/material/AccordionSummary";
import Alert, { type AlertColor } from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Chip from "@mui/material/Chip";
import Divider from "@mui/material/Divider";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import { addDays } from "@/lib/dates";
import { useLive } from "@/lib/client/useLive";
import type { Live } from "@/lib/live";
import type { HourForecast, Weather, WeatherAlert } from "@/lib/types";
import { useClock } from "../ClockProvider";
import { ExpandableCard } from "../ExpandableCard";
import { ScrollRow } from "../ScrollRow";
import { WeatherIcon } from "../WeatherIcon";

type Units = Weather["units"];

const degrees = (value: number) => `${Math.round(value)}°`;

/** "0.25 in" / "6.4 mm", or null when there's effectively none. */
function formatAmount(value: number, unit: string): string | null {
  const minimum = unit === "in" ? 0.005 : 0.05;
  if (value < minimum) return null;
  const digits = unit === "in" && value < 0.1 ? 2 : 1;
  return `${value.toFixed(digits)} ${unit}`;
}

const ALERT_COLORS: Record<WeatherAlert["severity"], AlertColor> = {
  Extreme: "error",
  Severe: "error",
  Moderate: "warning",
  Minor: "info",
  Unknown: "info",
};

export function WeatherWidget({ initial }: { initial: Live<Weather> }) {
  const [live] = useLive("weather", initial);
  const weather = live.data;

  return (
    <ExpandableCard
      live={live}
      expanded={weather && <WeatherDetails weather={weather} />}
      moreLabel={weather ? "See more" : undefined}
      footer={
        weather && (
          <Box sx={{ px: 1.5 }}>
            <HourlyStrip hours={weather.hourly} units={weather.units} />
          </Box>
        )
      }
    >
      <Stack direction="row" spacing={2} sx={{ alignItems: "flex-start", justifyContent: "space-between" }}>
        <Stack spacing={1} sx={{ minWidth: 0 }}>
          <ClockFace />
          {weather && weather.alerts.length > 0 && <AlertChip alerts={weather.alerts} />}
        </Stack>
        {weather ? <CurrentConditions weather={weather} /> : <Typography color="text.secondary">No weather yet</Typography>}
      </Stack>
    </ExpandableCard>
  );
}

function ClockFace() {
  const { now, format } = useClock();
  // "10:09 AM" at full size is too wide for the card, so AM/PM is set smaller (24-hour locales have none).
  const [time, period] = format(now, { hour: "numeric", minute: "2-digit" }).split(/\s/);
  return (
    <Stack sx={{ minWidth: 0 }}>
      <Typography variant="h1" component="p" noWrap>
        {time}
        {period && (
          <Typography variant="h4" component="span" sx={{ ml: 1 }}>
            {period}
          </Typography>
        )}
      </Typography>
      <Typography variant="h4" component="p" color="text.secondary" noWrap>
        {format(now, { weekday: "long", month: "long", day: "numeric" })}
      </Typography>
    </Stack>
  );
}

function AlertChip({ alerts }: { alerts: WeatherAlert[] }) {
  const [first] = alerts;
  const more = alerts.length > 1 ? ` +${alerts.length - 1}` : "";
  return (
    <Chip
      icon={<WarningAmberIcon />}
      color={ALERT_COLORS[first.severity]}
      label={`${first.event}${more}`}
      size="small"
      sx={{ alignSelf: "flex-start", maxWidth: 1 }}
    />
  );
}

function CurrentConditions({ weather }: { weather: Weather }) {
  const { current, daily } = weather;
  const today = daily[0];
  return (
    <Stack sx={{ alignItems: "flex-end", flexShrink: 0 }}>
      <Stack direction="row" spacing={1} sx={{ alignItems: "center" }}>
        <WeatherIcon conditions={current.conditions} sx={{ fontSize: 44 }} />
        <Typography variant="h2" component="p">
          {degrees(current.temperature)}
        </Typography>
      </Stack>
      <Typography color="text.secondary" noWrap>
        {current.conditions.label}
      </Typography>
      {today && (
        <Typography variant="body2" color="text.secondary">
          H {degrees(today.high)} · L {degrees(today.low)}
        </Typography>
      )}
    </Stack>
  );
}

/**
 * Hours side by side, scrolled with a swipe or the arrows. The detailed version (expanded view) adds a
 * precipitation-chance bar and the expected amount for each hour.
 */
function HourlyStrip({ hours, units, detailed = false }: { hours: HourForecast[]; units: Units; detailed?: boolean }) {
  const { format } = useClock();
  // On the compact card, skip the chance row entirely when the day is dry.
  const showChance = detailed || hours.some((hour) => hour.precipitationChance >= 10);
  const showAmount =
    detailed && hours.some((hour) => [hour.precipitation, hour.snowfall].some((value) => formatAmount(value, units.precipitation)));
  return (
    <ScrollRow label="hours" spacing={detailed ? 1 : 0.5}>
      {hours.map((hour, index) => {
        const amount = formatAmount(hour.precipitation, units.precipitation);
        const snow = formatAmount(hour.snowfall, units.precipitation);
        return (
          <Stack key={hour.time} spacing={0.5} sx={{ alignItems: "center", flexShrink: 0, minWidth: detailed ? 72 : 52 }}>
            <Typography variant="caption" color="text.secondary">
              {index === 0 ? "Now" : format(hour.time, { hour: "numeric" })}
            </Typography>
            <WeatherIcon conditions={hour.conditions} fontSize={detailed ? "medium" : "small"} />
            <Typography variant={detailed ? "body1" : "body2"} sx={{ fontWeight: 600 }}>
              {degrees(hour.temperature)}
            </Typography>
            {detailed && <ChanceBar chance={hour.precipitationChance} />}
            {showChance && (
              <Typography variant="caption" color="info.light">
                {hour.precipitationChance}%
              </Typography>
            )}
            {showAmount && (
              <Typography variant="caption" color="text.secondary" sx={{ minHeight: "1lh" }}>
                {snow ? `${snow} snow` : amount}
              </Typography>
            )}
          </Stack>
        );
      })}
    </ScrollRow>
  );
}

function ChanceBar({ chance }: { chance: number }) {
  return (
    <Box
      aria-label={`${chance}% chance of precipitation`}
      sx={{ width: 10, height: 56, borderRadius: 1, bgcolor: "action.hover", display: "flex", alignItems: "flex-end" }}
    >
      <Box sx={{ width: 1, height: `${chance}%`, borderRadius: 1, bgcolor: "info.main" }} />
    </Box>
  );
}

function WeatherDetails({ weather }: { weather: Weather }) {
  const { format, today, formatDay } = useClock();
  const { current, hourly, daily, units, alerts, location } = weather;
  const dayLabel = (day: string) =>
    day === today ? "Today" : day === addDays(today, 1) ? "Tomorrow" : formatDay(day, { weekday: "long" });

  return (
    <Stack spacing={3}>
      <Stack direction="row" spacing={3} sx={{ alignItems: "center" }}>
        <WeatherIcon conditions={current.conditions} sx={{ fontSize: 96 }} />
        <Stack>
          <Typography variant="h1" component="p">
            {degrees(current.temperature)}
          </Typography>
          <Typography variant="h4" component="p" color="text.secondary">
            {current.conditions.label}
          </Typography>
        </Stack>
        <Stack sx={{ ml: "auto", textAlign: "right" }}>
          <Typography>Feels like {degrees(current.feelsLike)}</Typography>
          <Typography>Humidity {Math.round(current.humidity)}%</Typography>
          <Typography>
            Wind {Math.round(current.windSpeed)} {units.wind}
          </Typography>
          <Typography variant="caption" color="text.secondary">
            {[location, current.observedAt ? `Observed ${format(current.observedAt, { timeStyle: "short" })}` : "Forecast"]
              .filter(Boolean)
              .join(" · ")}
          </Typography>
        </Stack>
      </Stack>

      {alerts.length > 0 && (
        <Stack spacing={1}>
          {alerts.map((alert) => (
            <AlertDetails key={alert.id} alert={alert} />
          ))}
        </Stack>
      )}

      <Divider />
      <Typography variant="overline" color="text.secondary">
        Next 24 hours · chance and amount of precipitation
      </Typography>
      <HourlyStrip hours={hourly} units={units} detailed />
      <Divider />

      <Stack divider={<Divider flexItem />} spacing={1}>
        {daily.map((day) => {
          const amount = formatAmount(day.precipitation, units.precipitation);
          const snow = formatAmount(day.snowfall, units.precipitation);
          return (
            <Stack key={day.day} direction="row" spacing={2} sx={{ alignItems: "center" }}>
              <Typography sx={{ width: 104, fontWeight: 600 }}>{dayLabel(day.day)}</Typography>
              <WeatherIcon conditions={day.conditions} />
              <Typography sx={{ flex: 1, minWidth: 0 }} color="text.secondary" noWrap>
                {day.conditions.label}
              </Typography>
              <Stack sx={{ width: 120, alignItems: "flex-end" }}>
                <Typography color="info.light" sx={{ visibility: day.precipitationChance ? "visible" : "hidden" }}>
                  {day.precipitationChance}%
                </Typography>
                {(amount || snow) && (
                  <Typography variant="caption" color="text.secondary">
                    {[amount, snow && `${snow} snow`].filter(Boolean).join(" · ")}
                  </Typography>
                )}
              </Stack>
              <Typography sx={{ width: 96, textAlign: "right" }}>
                <strong>{degrees(day.high)}</strong> / {degrees(day.low)}
              </Typography>
            </Stack>
          );
        })}
      </Stack>
      <Typography variant="caption" color="text.secondary">
        Forecast and alerts from the National Weather Service
      </Typography>
    </Stack>
  );
}

function AlertDetails({ alert }: { alert: WeatherAlert }) {
  const { format } = useClock();
  return (
    <Accordion disableGutters>
      <AccordionSummary expandIcon={<ExpandMoreIcon />}>
        <Alert severity={ALERT_COLORS[alert.severity]} sx={{ flex: 1, py: 0 }}>
          <strong>{alert.event}</strong>
          {alert.ends && ` · until ${format(alert.ends, { weekday: "short", hour: "numeric", minute: "2-digit" })}`}
        </Alert>
      </AccordionSummary>
      <AccordionDetails>
        <Stack spacing={1.5}>
          <Typography sx={{ fontWeight: 600 }}>{alert.headline}</Typography>
          <Typography variant="body2" sx={{ whiteSpace: "pre-line" }}>
            {alert.description}
          </Typography>
          {alert.instruction && (
            <Typography variant="body2" color="text.secondary" sx={{ whiteSpace: "pre-line" }}>
              {alert.instruction}
            </Typography>
          )}
        </Stack>
      </AccordionDetails>
    </Accordion>
  );
}
