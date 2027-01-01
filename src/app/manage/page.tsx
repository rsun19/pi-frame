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
import { ScreenManager } from "@/components/ScreenManager";
import { isAccessKeyValid } from "@/lib/server/api";
import { listCalendars } from "@/lib/server/calendar";
import { getPhotos } from "@/lib/server/photos";
import { readSettings } from "@/lib/server/storage";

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
          <Typography color="text.secondary">Add photos and calendars, and choose when the screen is on.</Typography>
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

  const [photos, calendars, { screen }] = await Promise.all([getPhotos(), listCalendars(), readSettings()]);
  return (
    <ManageTabs
      photos={<PhotoManager initial={photos} accessKey={accessKey} />}
      calendars={<CalendarManager initial={calendars} accessKey={accessKey} />}
      settings={<ScreenManager initial={screen} accessKey={accessKey} />}
    />
  );
}
