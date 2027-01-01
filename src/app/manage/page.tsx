import Alert from "@mui/material/Alert";
import Container from "@mui/material/Container";
import Skeleton from "@mui/material/Skeleton";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { CalendarManager } from "@/components/CalendarManager";
import { ManageTabs } from "@/components/ManageTabs";
import { PhotoManager } from "@/components/PhotoManager";
import { SettingsManager } from "@/components/SettingsManager";
import { isAccessKeyValid } from "@/lib/server/api";
import { listCalendars } from "@/lib/server/calendar";
import { getConfig } from "@/lib/server/config";
import { getPhotos } from "@/lib/server/photos";
import { readFrameSettings } from "@/lib/server/settings";

export const metadata: Metadata = { title: "Manage · Frame" };

/** Opened from the QR code on the frame, on a phone on the same network. */
export default function ManagePage({ searchParams }: PageProps<"/manage">) {
  return (
    <Container maxWidth="sm" sx={{ py: 4 }}>
      <Stack spacing={3}>
        <Stack spacing={0.5}>
          <Typography variant="h2" component="h1">
            Frame
          </Typography>
          <Typography color="text.secondary">Add photos and calendars, and change how the frame works.</Typography>
        </Stack>
        <Suspense fallback={<Skeleton variant="rounded" height={240} />}>
          <Manager searchParams={searchParams} />
        </Suspense>
      </Stack>
    </Container>
  );
}

async function Manager({ searchParams }: Pick<PageProps<"/manage">, "searchParams">) {
  await connection();
  const { key } = await searchParams;
  const accessKey = typeof key === "string" ? key : "";

  if (!isAccessKeyValid(accessKey)) {
    return <Alert severity="info">Scan the QR code on the frame to open this page.</Alert>;
  }

  const [photos, calendars, settings] = await Promise.all([getPhotos(), listCalendars(), readFrameSettings()]);
  return (
    <ManageTabs
      panels={{
        photos: <PhotoManager initial={photos} accessKey={accessKey} />,
        settings: <SettingsManager initial={settings} accessKey={accessKey} locale={getConfig().LOCALE} />,
        calendars: <CalendarManager initial={calendars} accessKey={accessKey} />,
      }}
    />
  );
}
