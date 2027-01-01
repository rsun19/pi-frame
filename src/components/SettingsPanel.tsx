"use client";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import ButtonBase from "@mui/material/ButtonBase";
import Container from "@mui/material/Container";
import Skeleton from "@mui/material/Skeleton";
import Slide, { type SlideProps } from "@mui/material/Slide";
import Typography from "@mui/material/Typography";
import { useEffect, useState } from "react";
import { errorMessage, manageRequest } from "@/lib/client/api";
import { useSwipeDown } from "@/lib/client/useSwipeDown";
import { refreshLive } from "@/lib/live";
import type { CalendarSource } from "@/lib/types";
import { CalendarManager } from "./CalendarManager";
import { useClock } from "./ClockProvider";
import { KioskDialog } from "./KioskDialog";
import { ManageTabs } from "./ManageTabs";
import { WithKeyboard } from "./OnScreenKeyboard";
import { SettingsManager } from "./SettingsManager";
import { useFrameSettings } from "./SettingsProvider";
import { useAwake } from "./SleepProvider";

const SlideDown = (props: SlideProps) => <Slide {...props} direction="down" />;

/** Settings on the frame itself: swipe down from the top edge, or tap the small handle there. */
export function SettingsPanel({ accessKey }: { accessKey: string }) {
  const [open, setOpen] = useState(false);
  const awake = useAwake();
  useSwipeDown(() => setOpen(true), awake && !open);

  const close = () => {
    if (!open) return;
    setOpen(false);
    // Show what was changed right away instead of at the next refresh.
    refreshLive();
  };

  return (
    <>
      <ButtonBase
        aria-label="Open settings"
        onClick={() => setOpen(true)}
        sx={{
          position: "fixed",
          top: 0,
          left: "50%",
          translate: "-50%",
          width: 120,
          height: 20,
          pt: 0.5,
          alignItems: "flex-start",
          zIndex: "appBar",
        }}
      >
        <Box sx={{ width: 56, height: 4, borderRadius: 1, bgcolor: "text.secondary" }} />
      </ButtonBase>
      <KioskDialog open={open} onClose={close} transition={SlideDown} aria-label="Settings">
        <WithKeyboard>
          <Container maxWidth="sm" sx={{ py: 3 }}>
            <PanelContent accessKey={accessKey} />
          </Container>
        </WithKeyboard>
      </KioskDialog>
    </>
  );
}

/** Mounted each time the panel opens, so it always starts from what is saved now. */
function PanelContent({ accessKey }: { accessKey: string }) {
  const settings = useFrameSettings();
  const { locale } = useClock();
  const [calendars, setCalendars] = useState<CalendarSource[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    manageRequest<CalendarSource[]>("/api/calendars", accessKey).then(setCalendars, (caught) => setError(errorMessage(caught)));
  }, [accessKey]);

  return (
    <>
      <ManageTabs
        panels={{
          settings: <SettingsManager initial={settings} accessKey={accessKey} locale={locale} />,
          calendars: error ? (
            <Alert severity="error">{error}</Alert>
          ) : calendars ? (
            <CalendarManager initial={calendars} accessKey={accessKey} />
          ) : (
            <Skeleton variant="rounded" height={160} />
          ),
        }}
      />
      <Typography variant="body2" color="text.secondary" sx={{ pt: 3, textAlign: "center" }}>
        To add photos, tap the photo and scan its code with your phone.
      </Typography>
    </>
  );
}
