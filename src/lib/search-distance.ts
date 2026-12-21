type Coordinates = { lat: number; lng: number };

// WGS84 mean radius used by PostGIS when ST_DWithin uses its spherical model.
const earthRadiusM = 6_371_008.771415059;
export const radiusBoundaryToleranceM = 0.00001;

export function sphericalDistanceM(a: Coordinates, b: Coordinates): number {
  const valid = ({ lat, lng }: Coordinates) => Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180;
  if (!valid(a) || !valid(b)) return Infinity;
  const rad = Math.PI / 180;
  const h = Math.sin((b.lat - a.lat) * rad / 2) ** 2
    + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin((b.lng - a.lng) * rad / 2) ** 2;
  return 2 * earthRadiusM * Math.asin(Math.min(1, Math.sqrt(h)));
}

export function withinRadius(centre: Coordinates, point: Coordinates, radiusM: number) {
  return sphericalDistanceM(centre, point) <= radiusM + radiusBoundaryToleranceM;
}
