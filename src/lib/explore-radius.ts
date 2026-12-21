import { withinRadius } from "./search-distance";

export const exploreRadii = [10, 25, 50, 100] as const;
type Query = Record<string, string | string[] | undefined>;

export function exploreRadius(query: Query) {
  const values = [query.boardLat, query.boardLng, query.radiusKm];
  if (!values.every(value => typeof value === "string" && value.trim())) return null;
  const [lat, lng, km] = values.map(Number);
  if (!Number.isFinite(lat) || Math.abs(lat) > 90 || !Number.isFinite(lng) || Math.abs(lng) > 180
    || !exploreRadii.some(value => value === km)) return null;
  return { lat, lng, radiusM: km * 1000 };
}

export function insideExploreRadius(radius: ReturnType<typeof exploreRadius>, lat?: number | null, lng?: number | null) {
  if (!radius) return true;
  if (lat == null || lng == null) return false;
  return withinRadius(radius, { lat, lng }, radius.radiusM);
}
