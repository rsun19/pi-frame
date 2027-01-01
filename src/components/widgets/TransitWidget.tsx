"use client";
import DirectionsBusIcon from "@mui/icons-material/DirectionsBus";
import TrainIcon from "@mui/icons-material/Train";
import Box from "@mui/material/Box";
import Chip from "@mui/material/Chip";
import Divider from "@mui/material/Divider";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import { useLive } from "@/lib/client/useLive";
import type { Live } from "@/lib/live";
import type { Departure, TransitBoard, TransitMode } from "@/lib/types";
import { useClock } from "../ClockProvider";
import { ExpandableCard } from "../ExpandableCard";
import { FitList } from "../FitList";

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
  const ofMode = (mode: TransitMode) => groups.filter((group) => group.first.mode === mode);
  // Subway lines stay on top, even when a commuter train leaves sooner.
  const trains = [...ofMode("subway"), ...ofMode("train")];
  const buses = ofMode("bus");

  return (
    <ExpandableCard
      title={live.data?.station ?? "Departures"}
      icon={trains.length || !buses.length ? <TrainIcon fontSize="small" /> : <DirectionsBusIcon fontSize="small" />}
      live={live}
      expanded={<DepartureBoard trains={trains} buses={buses} />}
    >
      {!groups.length ? (
        <NoDepartures />
      ) : trains.length && buses.length ? (
        // Trains get full rows; buses share one line under them, soonest first.
        <Stack spacing={1} sx={{ height: 1 }}>
          <Box sx={{ flex: 1, minHeight: 0 }}>
            <DepartureRows groups={trains} />
          </Box>
          <Divider />
          <BusLine buses={buses} />
        </Stack>
      ) : (
        <DepartureRows groups={groups} />
      )}
    </ExpandableCard>
  );
}

const NoDepartures = () => <Typography color="text.secondary">No upcoming departures</Typography>;

function DepartureRows({ groups }: { groups: Group[] }) {
  return (
    <FitList>
      {groups.map((group) => (
        <DepartureRow key={group.key} group={group} perGroup={3} dense />
      ))}
    </FitList>
  );
}

/** The next bus on each route, on a single line; routes that don't fit are left off. */
function BusLine({ buses }: { buses: Group[] }) {
  const countdown = useCountdown();
  const nextByRoute = new Map<string, Group>();
  for (const group of buses) if (!nextByRoute.has(group.first.routeId)) nextByRoute.set(group.first.routeId, group);

  return (
    <Stack direction="row" spacing={1} sx={{ alignItems: "center" }}>
      <DirectionsBusIcon fontSize="small" sx={{ color: "text.secondary" }} />
      <Box sx={{ flex: 1, minWidth: 0, height: 24, display: "flex", flexWrap: "wrap", columnGap: 2, overflow: "hidden" }}>
        {[...nextByRoute.values()].map(({ key, first, times }) => (
          <Stack key={key} direction="row" spacing={0.75} sx={{ alignItems: "center", height: 24 }}>
            <RouteChip departure={first} dense />
            <Typography sx={{ fontWeight: 700 }}>{countdown(times[0])}</Typography>
          </Stack>
        ))}
      </Box>
    </Stack>
  );
}

function DepartureBoard({ trains, buses }: { trains: Group[]; buses: Group[] }) {
  const sections = [
    { title: "Trains", groups: trains },
    { title: "Buses", groups: buses },
  ].filter((section) => section.groups.length);
  if (!sections.length) return <NoDepartures />;

  return (
    <Stack spacing={4}>
      {sections.map(({ title, groups }) => (
        <Stack key={title} spacing={2}>
          {sections.length > 1 && (
            <Typography variant="overline" color="text.secondary">
              {title}
            </Typography>
          )}
          <Stack divider={<Divider flexItem />} spacing={2}>
            {groups.map((group) => (
              <DepartureRow key={group.key} group={group} perGroup={6} />
            ))}
          </Stack>
        </Stack>
      ))}
    </Stack>
  );
}

function RouteChip({ departure, dense = false }: { departure: Departure; dense?: boolean }) {
  return (
    <Chip
      label={departure.routeName}
      size={dense ? "small" : "medium"}
      sx={{ bgcolor: `#${departure.color}`, color: `#${departure.textColor}`, minWidth: dense ? 48 : 56, fontWeight: 600 }}
    />
  );
}

function DepartureRow({ group: { first, times }, perGroup, dense = false }: { group: Group; perGroup: number; dense?: boolean }) {
  const countdown = useCountdown();
  return (
    <Stack direction="row" spacing={1.5} sx={{ alignItems: "center" }}>
      <RouteChip departure={first} dense={dense} />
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
  );
}
