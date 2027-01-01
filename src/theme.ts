"use client";
import { createTheme } from "@mui/material/styles";

/** Dark, low-glare theme for a screen that is always on. All styling goes through these tokens. */
const theme = createTheme({
  cssVariables: true,
  palette: {
    mode: "dark",
    primary: { main: "#f4a7b9" },
    secondary: { main: "#8fd3c8" },
    background: { default: "#0d0f12", paper: "#171a1f" },
  },
  shape: { borderRadius: 20 },
  typography: {
    fontFamily: "var(--font-inter), system-ui, sans-serif",
    h1: { fontSize: "3.5rem", fontWeight: 600, lineHeight: 1 },
    h2: { fontSize: "2.5rem", fontWeight: 600, lineHeight: 1.1 },
    h3: { fontSize: "1.75rem", fontWeight: 600 },
    h4: { fontSize: "1.25rem", fontWeight: 600 },
    overline: { fontWeight: 600, letterSpacing: "0.12em" },
  },
  components: {
    MuiCard: {
      defaultProps: { elevation: 0 },
      styleOverrides: { root: { position: "relative", height: "100%", display: "flex", flexDirection: "column" } },
    },
    MuiCardActionArea: {
      styleOverrides: {
        root: {
          flex: 1,
          minHeight: 0,
          display: "flex",
          flexDirection: "column",
          alignItems: "stretch",
          justifyContent: "flex-start",
        },
      },
    },
    MuiChip: {
      styleOverrides: { label: { fontWeight: 700 } },
    },
  },
});

export default theme;
