import "server-only";

const RAD = Math.PI / 180;
const J2000_MS = Date.UTC(2000, 0, 1, 12);
const DAY_MS = 86_400_000;
/** The sun's upper edge at the horizon, allowing for refraction. */
const SUNRISE_ALTITUDE = -0.833;

/** Whether the sun is up at a place and time (low-precision solar position, good to a minute or two). */
export function isDaylight(time: number, latitude: number, longitude: number): boolean {
  const days = (time - J2000_MS) / DAY_MS;
  const meanAnomaly = (357.529 + 0.98560028 * days) * RAD;
  const meanLongitude = 280.459 + 0.98564736 * days;
  const eclipticLongitude =
    (meanLongitude + 1.915 * Math.sin(meanAnomaly) + 0.02 * Math.sin(2 * meanAnomaly)) * RAD;
  const obliquity = (23.439 - 0.00000036 * days) * RAD;

  const declination = Math.asin(Math.sin(obliquity) * Math.sin(eclipticLongitude));
  const rightAscension = Math.atan2(Math.cos(obliquity) * Math.sin(eclipticLongitude), Math.cos(eclipticLongitude));
  const siderealDegrees = (280.46061837 + 360.98564736629 * days + longitude) % 360;
  const hourAngle = siderealDegrees * RAD - rightAscension;

  const altitude = Math.asin(
    Math.sin(latitude * RAD) * Math.sin(declination) +
      Math.cos(latitude * RAD) * Math.cos(declination) * Math.cos(hourAngle),
  );
  return altitude / RAD > SUNRISE_ALTITUDE;
}
