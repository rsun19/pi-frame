import Alert from "@mui/material/Alert";
import Container from "@mui/material/Container";
import Skeleton from "@mui/material/Skeleton";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { PhotoManager } from "@/components/PhotoManager";
import { getPhotos, isUploadKeyValid } from "@/lib/server/photos";

export const metadata: Metadata = { title: "Add photos · Frame" };

/** Opened from the QR code on the frame, on a phone on the same network. */
export default function UploadPage({ searchParams }: PageProps<"/upload">) {
  return (
    <Container maxWidth="sm" sx={{ py: 4 }}>
      <Stack spacing={3}>
        <Stack spacing={0.5}>
          <Typography variant="h2" component="h1">
            Photos
          </Typography>
          <Typography color="text.secondary">Pick photos from your phone and they’ll join the slideshow.</Typography>
        </Stack>
        <Suspense fallback={<Skeleton variant="rounded" height={56} />}>
          <Uploader searchParams={searchParams} />
        </Suspense>
      </Stack>
    </Container>
  );
}

async function Uploader({ searchParams }: Pick<PageProps<"/upload">, "searchParams">) {
  await connection();
  const { key } = await searchParams;
  const uploadKey = typeof key === "string" ? key : "";

  if (!isUploadKeyValid(uploadKey)) {
    return <Alert severity="info">Scan the QR code on the frame to open this page.</Alert>;
  }
  return <PhotoManager initial={await getPhotos()} uploadKey={uploadKey} />;
}
