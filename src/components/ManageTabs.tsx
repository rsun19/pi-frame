"use client";
import CalendarMonthIcon from "@mui/icons-material/CalendarMonth";
import PhotoLibraryIcon from "@mui/icons-material/PhotoLibrary";
import SettingsIcon from "@mui/icons-material/Settings";
import Box from "@mui/material/Box";
import Tab from "@mui/material/Tab";
import Tabs from "@mui/material/Tabs";
import { type ReactNode, useState } from "react";

const TABS = [
  { id: "photos", label: "Photos", icon: <PhotoLibraryIcon /> },
  { id: "settings", label: "Settings", icon: <SettingsIcon /> },
  { id: "calendars", label: "Calendars", icon: <CalendarMonthIcon /> },
] as const;

type TabId = (typeof TABS)[number]["id"];

/** Shows a tab for each panel given. All panels stay mounted so switching keeps their state and lists current. */
export function ManageTabs({ panels }: { panels: Partial<Record<TabId, ReactNode>> }) {
  const tabs = TABS.filter(({ id }) => panels[id]);
  const [current, setCurrent] = useState<TabId>(tabs[0].id);

  return (
    <>
      <Tabs value={current} onChange={(_, id: TabId) => setCurrent(id)} variant="fullWidth">
        {tabs.map(({ id, label, icon }) => (
          <Tab key={id} value={id} label={label} icon={icon} />
        ))}
      </Tabs>
      {tabs.map(({ id }) => (
        <Box key={id} role="tabpanel" hidden={current !== id} sx={{ pt: 3 }}>
          {panels[id]}
        </Box>
      ))}
    </>
  );
}
