import Box from "@mui/material/Box";
import type { ReactNode } from "react";

/**
 * A vertical list that shows only the rows that fit completely. Rows that don't fit wrap
 * into a second column, which sits outside the box and is hidden, so no row is ever cut
 * in half, whatever the card's height.
 */
export function FitList({ gap = 1, children }: { gap?: number; children: ReactNode }) {
  return (
    <Box
      sx={{
        height: 1,
        display: "flex",
        flexDirection: "column",
        flexWrap: "wrap",
        alignContent: "flex-start",
        overflow: "hidden",
        rowGap: gap,
        columnGap: "100%",
        "& > *": { width: 1 },
      }}
    >
      {children}
    </Box>
  );
}
