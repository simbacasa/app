import { describe, expect, it } from "vitest";
import { exploreRadius, insideExploreRadius } from "../explore-radius";

describe("Explore radius", () => {
  it("uses the chosen centre and distance for rural and urban searches", () => {
    const radius = exploreRadius({ boardLat: "52.52", boardLng: "13.405", radiusKm: "50" });
    expect(insideExploreRadius(radius, 52.39, 13.06)).toBe(true);
    expect(insideExploreRadius(radius, 53.22, 13.31)).toBe(false);
    expect(insideExploreRadius(radius, null, null)).toBe(false);
  });

  it("ignores incomplete or unsupported radius filters", () => {
    expect(exploreRadius({ boardLat: "52.52", radiusKm: "25" })).toBeNull();
    expect(exploreRadius({ boardLat: "91", boardLng: "13.405", radiusKm: "25" })).toBeNull();
  });
});

it("includes the boundary without rounding a home just outside into the radius", () => {
  const centre = { lat: 52.52, lng: 13.405, radiusM: 25_000 };
  const degrees = (m: number) => m / 6_371_008.771415059 * 180 / Math.PI;
  expect(insideExploreRadius(centre, centre.lat + degrees(24_999.9), centre.lng)).toBe(true);
  expect(insideExploreRadius(centre, centre.lat + degrees(25_000), centre.lng)).toBe(true);
  expect(insideExploreRadius(centre, centre.lat + degrees(25_000.1), centre.lng)).toBe(false);
  expect(insideExploreRadius(centre, NaN, centre.lng)).toBe(false);
  expect(insideExploreRadius(centre, 52.39, 13.06)).toBe(false);
  expect(insideExploreRadius({ ...centre, radiusM: 50_000 }, 52.39, 13.06)).toBe(true);
});
