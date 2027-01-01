import Box from "@mui/material/Box";
import Skeleton from "@mui/material/Skeleton";
import { connection } from "next/server";
import { type ReactNode, Suspense } from "react";
import { ClockProvider } from "@/components/ClockProvider";
import { SettingsPanel } from "@/components/SettingsPanel";
import { SettingsProvider } from "@/components/SettingsProvider";
import { SleepProvider } from "@/components/SleepProvider";
import { CalendarWidget } from "@/components/widgets/CalendarWidget";
import { PhotoWidget } from "@/components/widgets/PhotoWidget";
import { TransitWidget } from "@/components/widgets/TransitWidget";
import { WeatherWidget } from "@/components/widgets/WeatherWidget";
import { shuffle } from "@/lib/photos";
import { getManageQrCode, isAccessKeyValid } from "@/lib/server/api";
import { getCalendar } from "@/lib/server/calendar";
import { getConfig } from "@/lib/server/config";
import { getPhotos } from "@/lib/server/photos";
import { getFrameState } from "@/lib/server/settings";
import { getTransit } from "@/lib/server/transit";
import { getWeather } from "@/lib/server/weather";

/**
 * The kiosk dashboard. The shell renders immediately and each card streams in as its
 * data arrives on the server; after hydration every card refreshes itself.
 */
export default function DashboardPage({ searchParams }: PageProps<"/">) {
  return (
    <Suspense>
      <Dashboard searchParams={searchParams} />
    </Suspense>
  );
}

/**
 * The kiosk opens this page with the access key. Anyone else on the network who opens it sees the
 * dashboard without the QR code and settings, which would hand them the key.
 */
async function Dashboard({ searchParams }: Pick<PageProps<"/">, "searchParams">) {
  await connection();
  const { key } = await searchParams;
  const accessKey = typeof key === "string" ? key : "";
  const isFrame = isAccessKeyValid(accessKey);
  const config = getConfig();

  return (
    <ClockProvider initialNow={Date.now()} timeZone={config.TIME_ZONE} locale={config.LOCALE}>
      <SettingsProvider initial={await getFrameState()}>
        <SleepProvider accessKey={isFrame ? accessKey : undefined}>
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
              // Leaves vertical movement to the swipe that opens the settings panel.
              touchAction: "pan-x",
            }}
          >
            <Area name="photo">
              <PhotoCard showQrCode={isFrame} />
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
          {isFrame && <SettingsPanel accessKey={accessKey} />}
        </SleepProvider>
      </SettingsProvider>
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

async function PhotoCard({ showQrCode }: { showQrCode: boolean }) {
  const [photos, qrCode] = await Promise.all([getPhotos(), showQrCode ? getManageQrCode() : undefined]);
  const initial = { ...photos, data: photos.data && shuffle(photos.data) };
  return <PhotoWidget initial={initial} qrCode={qrCode} />;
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
