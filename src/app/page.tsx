import Box from "@mui/material/Box";
import Skeleton from "@mui/material/Skeleton";
import { connection } from "next/server";
import { type ReactNode, Suspense } from "react";
import { ClockProvider } from "@/components/ClockProvider";
import { SleepProvider } from "@/components/SleepProvider";
import { CalendarWidget } from "@/components/widgets/CalendarWidget";
import { PhotoWidget } from "@/components/widgets/PhotoWidget";
import { TransitWidget } from "@/components/widgets/TransitWidget";
import { WeatherWidget } from "@/components/widgets/WeatherWidget";
import { shuffle } from "@/lib/photos";
import { getManageQrCode } from "@/lib/server/api";
import { getCalendar } from "@/lib/server/calendar";
import { getConfig } from "@/lib/server/config";
import { getPhotos } from "@/lib/server/photos";
import { getScreen } from "@/lib/server/screen";
import { getTransit } from "@/lib/server/transit";
import { getWeather } from "@/lib/server/weather";

/**
 * The kiosk dashboard. The shell renders immediately and each card streams in as its
 * data arrives on the server; after hydration every card refreshes itself.
 */
export default function DashboardPage() {
  return (
    <Suspense>
      <Dashboard />
    </Suspense>
  );
}

async function Dashboard() {
  await connection();
  const config = getConfig();

  return (
    <ClockProvider initialNow={Date.now()} timeZone={config.TIME_ZONE} locale={config.LOCALE}>
      <SleepProvider initial={await getScreen()}>
        <Box
          component="main"
          sx={{
            height: "100dvh",
            p: 1.5,
            gap: 1.5,
            display: "grid",
            gridTemplateColumns: "minmax(0, 7fr) minmax(0, 5fr)",
            gridTemplateRows: "auto minmax(0, 3fr) minmax(0, 2fr)",
            gridTemplateAreas: `"photo weather" "photo transit" "photo calendar"`,
            overflow: "hidden",
          }}
        >
          <Area name="photo">
            <PhotoCard intervalMs={config.PHOTO_INTERVAL_SECONDS * 1000} />
          </Area>
          <Area name="weather">
            <WeatherCard />
          </Area>
          <Area name="transit">
            <TransitCard />
          </Area>
          <Area name="calendar">
            <CalendarCard />
          </Area>
        </Box>
      </SleepProvider>
    </ClockProvider>
  );
}

function Area({ name, children }: { name: string; children: ReactNode }) {
  return (
    <Box sx={{ gridArea: name, minHeight: 0, minWidth: 0 }}>
      <Suspense fallback={<Skeleton variant="rounded" sx={{ height: 1, minHeight: 120 }} />}>{children}</Suspense>
    </Box>
  );
}

async function PhotoCard({ intervalMs }: { intervalMs: number }) {
  const [photos, qrCode] = await Promise.all([getPhotos(), getManageQrCode()]);
  const initial = { ...photos, data: photos.data && shuffle(photos.data) };
  return <PhotoWidget initial={initial} intervalMs={intervalMs} qrCode={qrCode} />;
}

async function WeatherCard() {
  return <WeatherWidget initial={await getWeather()} />;
}

async function TransitCard() {
  return <TransitWidget initial={await getTransit()} />;
}

async function CalendarCard() {
  return <CalendarWidget initial={await getCalendar()} />;
}
