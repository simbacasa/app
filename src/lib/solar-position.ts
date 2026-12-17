/** Low-precision solar ephemeris in UTC, adequate for the globe's pixel grid. */
export function subsolarPoint(utcMs: number) {
  const radians = Math.PI / 180;
  const days = (utcMs - Date.UTC(2000, 0, 1, 12)) / 86_400_000;
  const anomaly = (((357.529 + .98560028 * days) % 360 + 360) % 360) * radians;
  const longitude = (((280.459 + .98564736 * days + 1.915 * Math.sin(anomaly) + .020 * Math.sin(2 * anomaly)) % 360 + 360) % 360) * radians;
  const tilt = (23.439 - .00000036 * days) * radians;
  const rightAscension = Math.atan2(Math.cos(tilt) * Math.sin(longitude), Math.cos(longitude)) / radians;
  const greenwichSidereal = ((280.46061837 + 360.98564736629 * days) % 360 + 360) % 360;
  return {
    lat: Math.asin(Math.sin(tilt) * Math.sin(longitude)) / radians,
    lng: ((rightAscension - greenwichSidereal + 180) % 360 + 360) % 360 - 180,
  };
}
