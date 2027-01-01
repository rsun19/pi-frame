"use client";
import ChevronLeftIcon from "@mui/icons-material/ChevronLeft";
import ChevronRightIcon from "@mui/icons-material/ChevronRight";
import IconButton from "@mui/material/IconButton";
import Stack from "@mui/material/Stack";
import { type PointerEvent, type ReactNode, useCallback, useEffect, useRef, useState } from "react";

type Props = {
  /** Names the content for the arrow buttons, e.g. "hours". */
  label: string;
  spacing: number;
  children: ReactNode;
};

/** A row that scrolls sideways by swipe, mouse drag or the arrows, which dim at either end. */
export function ScrollRow({ label, spacing, children }: Props) {
  const row = useRef<HTMLDivElement>(null);
  const [atEdge, setAtEdge] = useState({ start: true, end: false });

  const updateEdges = useCallback(() => {
    if (!row.current) return;
    const { scrollLeft, scrollWidth, clientWidth } = row.current;
    const start = scrollLeft <= 1;
    const end = scrollLeft + clientWidth >= scrollWidth - 1;
    setAtEdge((edge) => (edge.start === start && edge.end === end ? edge : { start, end }));
  }, []);

  useEffect(() => {
    if (!row.current) return;
    const observer = new ResizeObserver(updateEdges);
    observer.observe(row.current);
    return () => observer.disconnect();
  }, [updateEdges]);

  // Not quite a full width, so the last item seen stays in view as a landmark.
  const scroll = (direction: 1 | -1) =>
    row.current?.scrollBy({ left: direction * row.current.clientWidth * 0.8, behavior: "smooth" });

  // Browsers scroll by touch and trackpad on their own, but not by dragging with a mouse.
  const dragWithMouse = (event: PointerEvent<HTMLDivElement>) => {
    if (event.pointerType === "mouse" && event.buttons === 1) event.currentTarget.scrollLeft -= event.movementX;
  };

  return (
    <Stack direction="row" spacing={0.5} sx={{ alignItems: "center" }}>
      <IconButton aria-label={`Earlier ${label}`} disabled={atEdge.start} onClick={() => scroll(-1)} edge="start">
        <ChevronLeftIcon />
      </IconButton>
      <Stack
        ref={row}
        direction="row"
        spacing={spacing}
        onScroll={updateEdges}
        onPointerDown={(event) => event.pointerType === "mouse" && event.currentTarget.setPointerCapture(event.pointerId)}
        onPointerMove={dragWithMouse}
        sx={{
          flex: 1,
          minWidth: 0,
          overflowX: "auto",
          overscrollBehaviorX: "contain",
          userSelect: "none",
          cursor: "grab",
          "&:active": { cursor: "grabbing" },
          scrollbarWidth: "none",
          "&::-webkit-scrollbar": { display: "none" },
        }}
      >
        {children}
      </Stack>
      <IconButton aria-label={`Later ${label}`} disabled={atEdge.end} onClick={() => scroll(1)} edge="end">
        <ChevronRightIcon />
      </IconButton>
    </Stack>
  );
}
