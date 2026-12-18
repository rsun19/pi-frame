"use client";
import AcUnitIcon from "@mui/icons-material/AcUnit";
import BedtimeIcon from "@mui/icons-material/Bedtime";
import CloudIcon from "@mui/icons-material/Cloud";
import FilterDramaIcon from "@mui/icons-material/FilterDrama";
import FoggyIcon from "@mui/icons-material/Foggy";
import GrainIcon from "@mui/icons-material/Grain";
import NightsStayIcon from "@mui/icons-material/NightsStay";
import ThunderstormIcon from "@mui/icons-material/Thunderstorm";
import UmbrellaIcon from "@mui/icons-material/Umbrella";
import WbSunnyIcon from "@mui/icons-material/WbSunny";
import type { SvgIconProps } from "@mui/material/SvgIcon";
import { describeWeather, type WeatherKind } from "@/lib/weather-codes";

type IconSet = { day: typeof WbSunnyIcon; night: typeof WbSunnyIcon; color: SvgIconProps["color"] };

const ICONS: Record<WeatherKind, IconSet> = {
  clear: { day: WbSunnyIcon, night: BedtimeIcon, color: "warning" },
  partly: { day: FilterDramaIcon, night: NightsStayIcon, color: "warning" },
  cloudy: { day: CloudIcon, night: CloudIcon, color: "disabled" },
  fog: { day: FoggyIcon, night: FoggyIcon, color: "disabled" },
  drizzle: { day: GrainIcon, night: GrainIcon, color: "info" },
  rain: { day: UmbrellaIcon, night: UmbrellaIcon, color: "info" },
  snow: { day: AcUnitIcon, night: AcUnitIcon, color: "inherit" },
  storm: { day: ThunderstormIcon, night: ThunderstormIcon, color: "secondary" },
};

type Props = Omit<SvgIconProps, "color"> & { code: number; isDay?: boolean };

export function WeatherIcon({ code, isDay = true, ...props }: Props) {
  const { label, kind } = describeWeather(code);
  const { day, night, color } = ICONS[kind];
  const Icon = isDay ? day : night;
  return <Icon titleAccess={label} color={color} {...props} />;
}
