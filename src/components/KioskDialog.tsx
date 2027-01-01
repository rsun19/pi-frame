"use client";
import CloseIcon from "@mui/icons-material/Close";
import Dialog, { type DialogProps } from "@mui/material/Dialog";
import Fade from "@mui/material/Fade";
import IconButton from "@mui/material/IconButton";
import { type ElementType, type ReactNode, useCallback, useEffect, useRef } from "react";
import { useAwake } from "./SleepProvider";

/** Closes itself after this long without a touch, returning to the dashboard. */
const IDLE_CLOSE_MS = 90_000;

type Props = {
  open: boolean;
  onClose: () => void;
  transition?: ElementType;
  children: ReactNode;
} & Pick<DialogProps, "aria-label">;

/** A full-screen view over the dashboard with a close button. */
export function KioskDialog({ open, onClose, transition = Fade, children, ...props }: Props) {
  const idleTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const latestClose = useRef(onClose);
  useEffect(() => {
    latestClose.current = onClose;
  });

  const resetIdle = useCallback(() => {
    clearTimeout(idleTimer.current);
    idleTimer.current = setTimeout(() => latestClose.current(), IDLE_CLOSE_MS);
  }, []);

  useEffect(() => {
    if (open) resetIdle();
    return () => clearTimeout(idleTimer.current);
  }, [open, resetIdle]);

  // Waking should always show the dashboard.
  const awake = useAwake();
  useEffect(() => {
    if (!awake) latestClose.current();
  }, [awake]);

  return (
    <Dialog
      fullScreen
      open={open}
      onClose={onClose}
      slots={{ transition }}
      slotProps={{ paper: { onPointerDown: resetIdle } }}
      {...props}
    >
      {children}
      <IconButton
        aria-label="Close"
        onClick={onClose}
        size="large"
        sx={{ position: "absolute", top: 12, right: 12, bgcolor: "action.selected" }}
      >
        <CloseIcon />
      </IconButton>
    </Dialog>
  );
}
