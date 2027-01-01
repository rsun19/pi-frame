import type { Theme } from "@mui/material/styles";

/** Each calendar gets a color by its position in the list. */
export const calendarColors = (theme: Theme) => [
  theme.palette.primary.main,
  theme.palette.secondary.main,
  theme.palette.warning.main,
  theme.palette.info.main,
  theme.palette.success.main,
];
