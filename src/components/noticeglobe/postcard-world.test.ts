import { describe, expect, it } from "vitest";
import { postcardBloom, postcardPathHeight } from "./featured-art";
import { dedicatedWalkingSurface, paintDedicatedComposition } from "./place-compositions";
import { cityArtwork, reviewDestinations } from "./city-registry";
import { localScenery, postcardSeason, regionalScenery } from "./postcard-world";

describe("NoticeGlobe seasonal scenery", () => {
  it("uses the destination calendar at a UTC month boundary", () => {
    const now = new Date("2026-03-01T02:00:00Z");
    expect(postcardSeason(now, "Asia/Tokyo", 35.68, 139.76, "temperate")).toBe("spring");
    expect(postcardSeason(now, "America/New_York", 40.71, -74.01, "temperate")).toBe("winter");
  });

  it("reverses temperate seasons in the Southern Hemisphere", () => {
    const now = new Date("2026-07-14T12:00:00Z");
    expect(postcardSeason(now, "Europe/Berlin", 52.52, 13.4, "temperate")).toBe("summer");
    expect(postcardSeason(now, "Africa/Johannesburg", -33.92, 18.42, "mediterranean")).toBe("winter");
  });

  it("uses tropical and desert seasons and keeps regional scenes free of city landmarks", () => {
    const now = new Date("2026-07-14T12:00:00Z");
    expect(postcardSeason(now, "Asia/Bangkok", 13.76, 100.5, "tropical")).toBe("lush");
    expect(postcardSeason(now, "Africa/Casablanca", 31.63, -8, "desert")).toBe("dry");
    expect(regionalScenery("MA", 32).snow).toBe(false);
    expect(cityArtwork("Worcester", "GB", 52.19, -2.22).landmark).toBe(false);
  });

  it("uses local bloom months and lets Simba follow the terrain", () => {
    expect(postcardBloom("Amsterdam", 3)).toBeUndefined();
    expect(postcardBloom("Amsterdam", 4)?.form).toBe("bed");
    expect(postcardBloom("Kyoto", 3)?.form).toBe("canopy");
    expect(postcardBloom("Mexico City", 4)?.colour).toBe("#ac92c3");
    expect(postcardBloom("Mexico City", 4, "winter")).toBeUndefined();
    expect(postcardPathHeight("Amsterdam", 88)).toBeLessThan(postcardPathHeight("Amsterdam", 20));
    expect(postcardPathHeight("Lisbon", 180)).toBeLessThan(postcardPathHeight("Lisbon", 0));
  });

  it("provides 44 distinct curated presets and stable fallback identities", () => {
    const curated = reviewDestinations.map(place => cityArtwork(place.name, place.country, place.lat, place.lng))
      .filter(scene => scene.landmark);
    expect(new Set(curated.map(scene => scene.art)).size).toBe(44);
    expect(curated.every(scene => localScenery[scene.art])).toBe(true);
    expect(cityArtwork("Freiburg", "DE", 48, 7.85)).toEqual(cityArtwork("Freiburg", "DE", 48, 7.85));
  });
});



it("anchors Amsterdam’s walking route to the rendered deck across both approaches and the arch", () => {
  const edges = new Map<number, number>();
  paintDedicatedComposition((x, y, width, height, colour) => {
    if (colour === "#e4d3ad" && x >= 95 && x <= 178 && width === 1 && height === 2) edges.set(x, y);
  }, "Amsterdam", "day", "spring");
  expect(edges.size).toBe(84);
  for (const [x, y] of edges) expect(dedicatedWalkingSurface("Amsterdam", x)).toBe(y);
  expect([0, 136, 269].map(x => dedicatedWalkingSurface("Amsterdam", x))).toEqual([69, 57, 69]);
});
