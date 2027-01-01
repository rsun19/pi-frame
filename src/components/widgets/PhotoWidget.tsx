"use client";
import AddAPhotoIcon from "@mui/icons-material/AddAPhoto";
import ChevronLeftIcon from "@mui/icons-material/ChevronLeft";
import ChevronRightIcon from "@mui/icons-material/ChevronRight";
import Box from "@mui/material/Box";
import IconButton from "@mui/material/IconButton";
import Paper from "@mui/material/Paper";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import { alpha, keyframes } from "@mui/material/styles";
import { type MouseEvent, type PointerEvent, type ReactNode, useEffect, useRef, useState } from "react";
import { useLive } from "@/lib/client/useLive";
import { useSlideshow } from "@/lib/client/useSlideshow";
import type { Live } from "@/lib/live";
import { photoUrl } from "@/lib/photos";
import { ExpandableCard } from "../ExpandableCard";
import { useFrameSettings } from "../SettingsProvider";

/** A sideways movement at least this long is a swipe, not a tap. */
const SWIPE_PX = 40;

const fadeIn = keyframes`from { opacity: 0; } to { opacity: 1; }`;

/** A stable empty list: a fresh `[]` each render would look like a new photo list to the slideshow. */
const NO_PHOTOS: string[] = [];

type QrCode = { url: string; image: string };

type Props = {
  /** Photo IDs, already shuffled by the server. */
  initial: Live<string[]>;
  /** Opens the phone page. Only given on the frame itself, because it contains the access key. */
  qrCode?: QrCode;
};

export function PhotoWidget({ initial, qrCode }: Props) {
  const [live] = useLive("photos", initial);
  const { slideshow } = useFrameSettings();
  const { current, step } = useSlideshow(live.data ?? NO_PHOTOS, slideshow.seconds * 1000);

  if (!current) {
    const empty = qrCode ? <UploadPrompt qrCode={qrCode} large /> : <NoPhotos />;
    return (
      <ExpandableCard live={live} expanded={empty}>
        {empty}
      </ExpandableCard>
    );
  }

  return (
    <ExpandableCard
      bleed
      live={live}
      expanded={
        <Box sx={{ position: "relative", height: 1 }}>
          <Swipeable step={step}>
            <PhotoStage id={current} fit="contain" />
          </Swipeable>
          <PhotoArrows step={step} />
          {qrCode && (
            <Paper sx={{ position: "absolute", left: 16, bottom: 16, p: 1.5, opacity: 0.9 }}>
              <UploadPrompt qrCode={qrCode} />
            </Paper>
          )}
        </Box>
      }
      footer={<PhotoArrows step={step} />}
    >
      <Swipeable step={step}>
        <PhotoStage id={current} fit="cover" />
      </Swipeable>
    </ExpandableCard>
  );
}

type Step = ReturnType<typeof useSlideshow>["step"];

/** Previous and next buttons over the photo's left and right edges. */
function PhotoArrows({ step }: { step: Step }) {
  if (!step) return null;
  const sides = [
    { label: "Previous photo", direction: -1, side: "left", icon: <ChevronLeftIcon /> },
    { label: "Next photo", direction: 1, side: "right", icon: <ChevronRightIcon /> },
  ] as const;
  return sides.map(({ label, direction, side, icon }) => (
    <IconButton
      key={side}
      aria-label={label}
      onClick={() => step(direction)}
      sx={(theme) => ({
        position: "absolute",
        top: "50%",
        [side]: 12,
        transform: "translateY(-50%)",
        color: "common.white",
        bgcolor: alpha(theme.palette.common.black, 0.4),
        "&:hover": { bgcolor: alpha(theme.palette.common.black, 0.6) },
      })}
    >
      {icon}
    </IconButton>
  ));
}

/** Changes photo on a sideways swipe (or mouse drag), without that also counting as a tap on the card. */
function Swipeable({ step, children }: { step: Step; children: ReactNode }) {
  const startX = useRef<number | null>(null);
  const swiped = useRef(false);

  const start = (event: PointerEvent) => {
    startX.current = event.clientX;
    swiped.current = false;
  };
  const end = (event: PointerEvent) => {
    const distance = event.clientX - (startX.current ?? event.clientX);
    startX.current = null;
    if (!step || Math.abs(distance) < SWIPE_PX) return;
    swiped.current = true;
    step(distance < 0 ? 1 : -1);
  };
  const swallowTap = (event: MouseEvent) => {
    if (swiped.current) event.stopPropagation();
  };

  return (
    <Box onPointerDown={start} onPointerUp={end} onClick={swallowTap} sx={{ height: 1, touchAction: "pan-y" }}>
      {children}
    </Box>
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
          draggable={false}
          sx={{
            position: "absolute",
            inset: 0,
            width: 1,
            height: 1,
            objectFit: fit,
            animation: index > 0 ? `${fadeIn} 0.8s ease-in-out` : undefined,
          }}
        />
      ))}
    </Box>
  );
}

const NoPhotos = () => <Typography color="text.secondary">No photos yet</Typography>;

function UploadPrompt({ qrCode, large = false }: { qrCode: QrCode; large?: boolean }) {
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
