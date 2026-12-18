"use client";
import CalendarMonthIcon from "@mui/icons-material/CalendarMonth";
import PhotoLibraryIcon from "@mui/icons-material/PhotoLibrary";
import Box from "@mui/material/Box";
import Tab from "@mui/material/Tab";
import Tabs from "@mui/material/Tabs";
import { type ReactNode, useState } from "react";

type Props = { photos: ReactNode; calendars: ReactNode };

/** Both panels stay mounted so switching tabs keeps their state and lists current. */
export function ManageTabs({ photos, calendars }: Props) {
  const [tab, setTab] = useState(0);
  const panels = [photos, calendars];

  return (
    <>
      <Tabs value={tab} onChange={(_, value: number) => setTab(value)} variant="fullWidth">
        <Tab icon={<PhotoLibraryIcon />} iconPosition="start" label="Photos" />
        <Tab icon={<CalendarMonthIcon />} iconPosition="start" label="Calendars" />
      </Tabs>
      {panels.map((panel, index) => (
        <Box key={index} role="tabpanel" hidden={tab !== index} sx={{ pt: 3 }}>
          {panel}
        </Box>
      ))}
    </>
  );
}
