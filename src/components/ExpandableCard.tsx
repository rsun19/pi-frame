"use client";
import ChevronRightIcon from "@mui/icons-material/ChevronRight";
import CloseIcon from "@mui/icons-material/Close";
import WarningAmberIcon from "@mui/icons-material/WarningAmber";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Card from "@mui/material/Card";
import CardActionArea from "@mui/material/CardActionArea";
import Dialog from "@mui/material/Dialog";
import Fade from "@mui/material/Fade";
import IconButton from "@mui/material/IconButton";
import Stack from "@mui/material/Stack";
import Tooltip from "@mui/material/Tooltip";
import Typography from "@mui/material/Typography";
import { type ReactNode, useCallback, useEffect, useRef, useState } from "react";
import type { Live } from "@/lib/live";
import { useClock } from "./ClockProvider";

/** An expanded card closes itself after this long without a touch, returning to the dashboard. */
const IDLE_CLOSE_MS = 90_000;

type Props = {
  title?: string;
  icon?: ReactNode;
  /** Shows a warning when the source's last refresh failed. */
  live?: Live<unknown>;
  /** Edge-to-edge content with no header or padding (used by photos). */
  bleed?: boolean;
  /** The compact card on the dashboard; tapping it opens `expanded`. */
  children: ReactNode;
  /** Shown under the tappable area and not tappable itself, e.g. a strip that scrolls sideways or buttons laid over the card. */
  footer?: ReactNode;
  /** Adds a button at the bottom that opens the full view, e.g. "See more". */
  moreLabel?: string;
  /** The full-screen view shown on tap. Only rendered while open. */
  expanded: ReactNode;
};

export function ExpandableCard({ title, icon, live, bleed = false, children, footer, moreLabel, expanded }: Props) {
  const [open, setOpen] = useState(false);
  const idleTimer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const close = useCallback(() => setOpen(false), []);
  const resetIdle = useCallback(() => {
    clearTimeout(idleTimer.current);
    idleTimer.current = setTimeout(close, IDLE_CLOSE_MS);
  }, [close]);

  useEffect(() => {
    if (open) resetIdle();
    return () => clearTimeout(idleTimer.current);
  }, [open, resetIdle]);

  const header = title && (
    <Stack direction="row" spacing={1} sx={{ alignItems: "center", color: "text.secondary" }}>
      {icon}
      <Typography variant="overline" sx={{ flex: 1, lineHeight: 1.5 }} noWrap>
        {title}
      </Typography>
      <StaleBadge live={live} />
    </Stack>
  );

  return (
    <>
      <Card>
        <CardActionArea onClick={() => setOpen(true)} sx={{ p: bleed ? 0 : 2, gap: 1 }}>
          {header}
          <Box sx={{ flex: 1, minHeight: 0, overflow: "hidden" }}>{children}</Box>
        </CardActionArea>
        {footer}
        {moreLabel && (
          <Button
            onClick={() => setOpen(true)}
            endIcon={<ChevronRightIcon />}
            sx={{ mx: 1, mb: 1, alignSelf: "stretch", color: "text.secondary" }}
          >
            {moreLabel}
          </Button>
        )}
      </Card>

      <Dialog
        fullScreen
        open={open}
        onClose={close}
        slots={{ transition: Fade }}
        slotProps={{ paper: { onPointerDown: resetIdle } }}
      >
        <Stack sx={{ height: 1, p: bleed ? 0 : 3, gap: 2 }}>
          {header && <Box sx={{ pr: 6 }}>{header}</Box>}
          <Box sx={{ flex: 1, minHeight: 0, overflow: "auto" }}>{open && expanded}</Box>
        </Stack>
        <IconButton
          aria-label="Close"
          onClick={close}
          size="large"
          sx={{ position: "absolute", top: 12, right: 12, bgcolor: "action.selected" }}
        >
          <CloseIcon />
        </IconButton>
      </Dialog>
    </>
  );
}

function StaleBadge({ live }: { live?: Live<unknown> }) {
  const { format } = useClock();
  if (!live?.error) return null;
  const since = live.fetchedAt ? `Showing data from ${format(live.fetchedAt, { timeStyle: "short" })}` : "No data yet";
  return (
    <Tooltip title={`${since}: ${live.error}`}>
      <WarningAmberIcon fontSize="small" color="warning" />
    </Tooltip>
  );
}
