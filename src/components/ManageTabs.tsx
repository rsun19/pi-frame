"use client";
import CalendarMonthIcon from "@mui/icons-material/CalendarMonth";
import PhotoLibraryIcon from "@mui/icons-material/PhotoLibrary";
import SettingsIcon from "@mui/icons-material/Settings";
import Box from "@mui/material/Box";
import Tab from "@mui/material/Tab";
import Tabs from "@mui/material/Tabs";
import { type ReactNode, useState } from "react";

type Props = { photos: ReactNode; calendars: ReactNode; settings: ReactNode };

/** All panels stay mounted so switching tabs keeps their state and lists current. */
export function ManageTabs({ photos, calendars, settings }: Props) {
  const [tab, setTab] = useState(0);
  const panels = [photos, calendars, settings];

  return (
    <>
      <Tabs value={tab} onChange={(_, value: number) => setTab(value)} variant="fullWidth">
        <Tab icon={<PhotoLibraryIcon />} label="Photos" />
        <Tab icon={<CalendarMonthIcon />} label="Calendars" />
        <Tab icon={<SettingsIcon />} label="Settings" />
      </Tabs>
      {panels.map((panel, index) => (
        <Box key={index} role="tabpanel" hidden={tab !== index} sx={{ pt: 3 }}>
          {panel}
        </Box>
      ))}
    </>
  );
}
