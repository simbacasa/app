import { expect, it } from "vitest";
import { publicFeaturedDestinations } from "@/lib/noticeglobe-featured";
import { cityArtwork } from "./city-registry";
import { localScenery, postcardLocalLight, postcardMonth, postcardSeason } from "./postcard-world";
import { representativePostcardSeason } from "./review-seasons";
import { seasonalFrontage, seasonalGardens, seasonalMotion, seasonalSky, winterFinish } from "./postcard-seasonal-atmosphere";

it("matches review and local calendar selection across all 35 destinations", () => {
  const today = new Date("2026-07-14T12:00Z");
  expect(publicFeaturedDestinations).toHaveLength(35);
  for (const [name, country, lat, lng] of publicFeaturedDestinations) {
    const { art, zone } = cityArtwork(name, country, lat, lng);
    for (const period of [1, 2, 3, 4]) {
      const review = representativePostcardSeason(name, country, lat, lng, period, today);
      expect(postcardMonth(review.date, zone, lng)).toBe(review.month);
      expect(postcardSeason(review.date, zone, lat, lng, localScenery[art].climate, art)).toBe(review.season);
    }
    const localHours = Array.from({ length: 24 }, (_, hour) => postcardLocalLight(new Date(Date.UTC(2026, 2, 20, hour)), zone, lat, lng));
    expect(localHours).toContain("day");
    expect(localHours).toContain("night");
    expect(localHours).toContain("morning");
    expect(localHours).toContain("evening");
  }
});

it("uses local boundaries and reverses the calendar in the Southern Hemisphere", () => {
  expect(postcardMonth(new Date("2026-04-30T16:30Z"), "Asia/Singapore", 103.82)).toBe(5);
  const january = new Date("2026-01-15T12:00Z");
  expect(postcardSeason(january, "Europe/Berlin", 52.52, 13.4, "temperate", "Berlin")).toBe("winter");
  expect(postcardSeason(january, "Africa/Johannesburg", -33.92, 18.42, "mediterranean", "Cape Town")).toBe("summer");
  expect(postcardSeason(january, "Pacific/Auckland", -36.85, 174.76, "temperate", "Auckland")).toBe("summer");
  expect(postcardSeason(january, "Asia/Makassar", -8.41, 115.18, "tropical", "Bali")).toBe("lush");
});

it("draws different skies and frontage details without adding snow in mild climates", () => {
  const pixels: unknown[] = [];
  const box = (...args: unknown[]) => pixels.push(args);
  const poses = ["spring", "summer", "autumn", "winter"] as const;
  const variants = poses.map(season => {
    pixels.length = 0;
    seasonalSky(box, "day", season, "temperate")(0, 0, 270, 90, "#b9d1cc");
    seasonalFrontage(box, [0, 67, 28, 34], "day", season, "temperate", true, "Berlin");
    return JSON.stringify(pixels);
  });
  expect(new Set(variants).size).toBe(4);
  pixels.length = 0;
  seasonalFrontage(box, [4, 69, 26, 19], "day", "winter", "mediterranean", false, "Cape Town");
  expect(JSON.stringify(pixels)).not.toContain("#e4e6dc");
  pixels.length = 0;
  seasonalMotion(box, "Bali", "lush", "day", 5_000, false);
  expect(pixels).toHaveLength(0);
  seasonalMotion(box, "Bali", "lush", "day", 15_000, false);
  expect(pixels).toHaveLength(5);
});

it("steps the sky in continuous pixel bands and keeps tropical vegetation through the dry season", () => {
  const tones: string[] = [];
  const paint = (_x: number, _y: number, _w: number, _h: number, colour: string) => tones.push(colour);
  seasonalSky(paint, "evening", "winter", "cold")(0, 0, 270, 75, "#405d72");
  expect(new Set(tones).size).toBe(10);
  tones.length = 0;
  seasonalGardens(paint, "Berlin", "day", "winter", true);
  expect(tones).toContain("#e4e6df");
  tones.length = 0;
  seasonalGardens(paint, "Bali", "day", "dry", false);
  expect(tones).toContain("#a9a575");
  expect(tones).not.toContain("#e4e6df");
});

it("limits winter finishing to the five selected cold-season streets", () => {
  const patches: unknown[][] = [];
  const draw = (...args: unknown[]) => patches.push(args);
  for (const city of ["Kyoto", "Lisbon", "Copenhagen", "Cape Town", "Bali"]) {
    winterFinish(draw, city, "day", [[12, 72, 30, 20]]);
  }
  expect(patches).toHaveLength(0);
  winterFinish(draw, "Berlin", "day", []);
  expect(patches).toHaveLength(15);
  expect(patches.every(([, y, width]) => Number(y) >= 68 && Number(width) <= 19)).toBe(true);
  patches.length = 0;
  seasonalMotion(draw, "Berlin", "winter", "night", 15_000, true, true);
  expect(patches).toHaveLength(5);
  patches.length = 0;
  seasonalMotion(draw, "Berlin", "winter", "night", 8_000, true, true);
  expect(patches).toHaveLength(0);
});

it("scales back Berlin's factory frontage while preserving the other quiet compositions", async () => {
  const { paintQuietPostcard } = await import("./quiet-postcards");
  const render = (city: "Berlin" | "Kyoto", finishing: boolean) => {
    const rects: Array<readonly [number, number, number, number, string]> = [];
    paintQuietPostcard((...rect) => rects.push(rect), city, "day", "spring", true, finishing);
    return rects;
  };
  const factoryWidth = (rects: ReturnType<typeof render>) => rects.find(([, , , , colour]) => colour === "#baa98c")?.[2];
  const before = render("Berlin", false);
  const after = render("Berlin", true);
  expect(factoryWidth(before)).toBe(94);
  expect(factoryWidth(after)).toBeLessThan(80);
  const tower = [204, 12, 1, 51, "#9c917b"];
  expect(before).toContainEqual(tower);
  expect(after).toContainEqual(tower);
  expect(render("Kyoto", true)).toEqual(render("Kyoto", false));
});
