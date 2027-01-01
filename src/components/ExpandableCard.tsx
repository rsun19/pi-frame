"use client";
import ChevronRightIcon from "@mui/icons-material/ChevronRight";
import WarningAmberIcon from "@mui/icons-material/WarningAmber";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Card from "@mui/material/Card";
import CardActionArea from "@mui/material/CardActionArea";
import Stack from "@mui/material/Stack";
import Tooltip from "@mui/material/Tooltip";
import Typography from "@mui/material/Typography";
import { type ReactNode, useState } from "react";
import type { Live } from "@/lib/live";
import { useClock } from "./ClockProvider";
import { KioskDialog } from "./KioskDialog";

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

      <KioskDialog open={open} onClose={() => setOpen(false)}>
        <Stack sx={{ height: 1, p: bleed ? 0 : 3, gap: 2 }}>
          {header && <Box sx={{ pr: 6 }}>{header}</Box>}
          <Box sx={{ flex: 1, minHeight: 0, overflow: "auto" }}>{open && expanded}</Box>
        </Stack>
      </KioskDialog>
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
