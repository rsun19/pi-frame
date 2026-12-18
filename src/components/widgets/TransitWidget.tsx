"use client";
import TrainIcon from "@mui/icons-material/Train";
import Chip from "@mui/material/Chip";
import Divider from "@mui/material/Divider";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import { useLive } from "@/lib/client/useLive";
import type { Live } from "@/lib/live";
import type { Departure, TransitBoard } from "@/lib/types";
import { useClock } from "../ClockProvider";
import { ExpandableCard } from "../ExpandableCard";

type Group = { key: string; first: Departure; times: number[] };

/** Groups departures by line and destination, ordered by the next departure. */
function groupDepartures(departures: Departure[], now: number): Group[] {
  const groups = new Map<string, Group>();
  for (const departure of departures) {
    if (departure.time < now) continue;
    const key = `${departure.routeId}|${departure.headsign}`;
    const group = groups.get(key) ?? { key, first: departure, times: [] };
    group.times.push(departure.time);
    groups.set(key, group);
  }
  return [...groups.values()].sort((a, b) => a.times[0] - b.times[0]);
}

function useCountdown() {
  const { now, format } = useClock();
  return (time: number) => {
    const minutes = Math.floor((time - now) / 60_000);
    if (minutes < 1) return "Now";
    if (minutes < 60) return `${minutes} min`;
    return format(time, { hour: "numeric", minute: "2-digit" });
  };
}

export function TransitWidget({ initial }: { initial: Live<TransitBoard> }) {
  const [live] = useLive("transit", initial);
  const { now } = useClock();
  const groups = groupDepartures(live.data?.departures ?? [], now);

  return (
    <ExpandableCard
      title={live.data?.station ?? "Trains"}
      icon={<TrainIcon fontSize="small" />}
      live={live}
      expanded={<DepartureList groups={groups} perGroup={6} />}
    >
      <DepartureList groups={groups.slice(0, 4)} perGroup={3} dense />
    </ExpandableCard>
  );
}

function DepartureList({ groups, perGroup, dense = false }: { groups: Group[]; perGroup: number; dense?: boolean }) {
  const countdown = useCountdown();

  if (!groups.length) {
    return <Typography color="text.secondary">No upcoming departures</Typography>;
  }

  return (
    <Stack divider={<Divider flexItem />} spacing={dense ? 1 : 2}>
      {groups.map(({ key, first, times }) => (
        <Stack key={key} direction="row" spacing={1.5} sx={{ alignItems: "center" }}>
          <Chip
            label={first.routeName}
            size={dense ? "small" : "medium"}
            sx={{ bgcolor: `#${first.color}`, color: `#${first.textColor}`, minWidth: 56 }}
          />
          <Typography variant={dense ? "body1" : "h4"} sx={{ flex: 1, minWidth: 0 }} noWrap>
            {first.headsign}
          </Typography>
          <Stack direction="row" spacing={dense ? 1.5 : 3} sx={{ flexShrink: 0 }}>
            {times.slice(0, perGroup).map((time, index) => (
              <Typography
                key={time}
                variant={dense ? "body1" : "h4"}
                color={index === 0 ? "text.primary" : "text.secondary"}
                sx={{ fontWeight: index === 0 ? 700 : 400 }}
              >
                {countdown(time)}
              </Typography>
            ))}
          </Stack>
        </Stack>
      ))}
    </Stack>
  );
}
