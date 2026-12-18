"use client";
import AddAPhotoIcon from "@mui/icons-material/AddAPhoto";
import Box from "@mui/material/Box";
import Paper from "@mui/material/Paper";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import { keyframes } from "@mui/material/styles";
import { useEffect, useState } from "react";
import { useLive } from "@/lib/client/useLive";
import { useSlideshow } from "@/lib/client/useSlideshow";
import type { Live } from "@/lib/live";
import { photoUrl } from "@/lib/photos";
import { ExpandableCard } from "../ExpandableCard";

const fadeIn = keyframes`from { opacity: 0; } to { opacity: 1; }`;

/** A stable empty list: a fresh `[]` each render would look like a new photo list to the slideshow. */
const NO_PHOTOS: string[] = [];

type Props = {
  /** Photo IDs, already shuffled by the server. */
  initial: Live<string[]>;
  intervalMs: number;
  qrCode: { url: string; image: string };
};

export function PhotoWidget({ initial, intervalMs, qrCode }: Props) {
  const [live] = useLive("photos", initial);
  const current = useSlideshow(live.data ?? NO_PHOTOS, intervalMs);

  if (!current) {
    return (
      <ExpandableCard live={live} expanded={<UploadPrompt qrCode={qrCode} large />}>
        <UploadPrompt qrCode={qrCode} large />
      </ExpandableCard>
    );
  }

  return (
    <ExpandableCard
      bleed
      live={live}
      expanded={
        <Box sx={{ position: "relative", height: 1 }}>
          <PhotoStage id={current} fit="contain" />
          <Paper sx={{ position: "absolute", left: 16, bottom: 16, p: 1.5, opacity: 0.9 }}>
            <UploadPrompt qrCode={qrCode} />
          </Paper>
        </Box>
      }
    >
      <PhotoStage id={current} fit="cover" />
    </ExpandableCard>
  );
}

/**
 * Crossfades between photos: the next image is decoded before it is shown, then fades in
 * over the previous one. Only two images are ever in the DOM, which keeps memory low.
 */
function PhotoStage({ id, fit }: { id: string; fit: "cover" | "contain" }) {
  const [layers, setLayers] = useState([id]);

  useEffect(() => {
    let cancelled = false;
    const image = new Image();
    image.src = photoUrl(id);
    image
      .decode()
      .catch(() => undefined)
      .then(() => {
        if (!cancelled) setLayers((previous) => (previous.at(-1) === id ? previous : [previous.at(-1)!, id]));
      });
    return () => {
      cancelled = true;
    };
  }, [id]);

  return (
    <Box sx={{ position: "relative", width: 1, height: 1, bgcolor: "common.black", overflow: "hidden" }}>
      {layers.map((layer, index) => (
        <Box
          key={layer}
          component="img"
          src={photoUrl(layer)}
          alt=""
          sx={{
            position: "absolute",
            inset: 0,
            width: 1,
            height: 1,
            objectFit: fit,
            animation: index > 0 ? `${fadeIn} 1.2s ease-in-out` : undefined,
          }}
        />
      ))}
    </Box>
  );
}

function UploadPrompt({ qrCode, large = false }: { qrCode: Props["qrCode"]; large?: boolean }) {
  return (
    <Stack
      direction={large ? "column" : "row"}
      spacing={large ? 2 : 1.5}
      sx={{ alignItems: "center", justifyContent: "center", height: large ? 1 : "auto", textAlign: large ? "center" : "left" }}
    >
      <Box
        component="img"
        src={qrCode.image}
        alt={`QR code for ${qrCode.url}`}
        sx={{ width: large ? 180 : 88, height: large ? 180 : 88, bgcolor: "common.white", borderRadius: 1 }}
      />
      <Stack spacing={0.5} sx={{ alignItems: large ? "center" : "flex-start" }}>
        {large && <AddAPhotoIcon color="primary" fontSize="large" />}
        <Typography variant={large ? "h3" : "body1"} sx={{ fontWeight: 600 }}>
          {large ? "Add your first photos" : "Photos & calendars"}
        </Typography>
        <Typography variant="body2" color="text.secondary">
          {large ? "Scan with your phone camera" : "Scan to add or change"}
        </Typography>
      </Stack>
    </Stack>
  );
}
