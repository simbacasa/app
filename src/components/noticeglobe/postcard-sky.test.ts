import { expect, it } from "vitest";
import { publicFeaturedDestinations } from "@/lib/noticeglobe-featured";
import { paintPostcardSky, postcardSky } from "./postcard-sky";

it("keeps the approved core colours for the explicit preview states", () => {
  const at = new Date("2026-03-20T12:00:00Z");
  const sky = (light: "morning" | "day" | "evening" | "night") =>
    postcardSky(at, 52.52, 13.405, "summer", "temperate", light);
  expect([sky("morning").upper, sky("morning").horizon]).toEqual(["#b5b9cf", "#f6ca96"]);
  expect([sky("day").upper, sky("day").horizon]).toEqual(["#92bfc9", "#d1e4d9"]);
  expect([sky("evening").upper, sky("evening").horizon]).toEqual(["#b0a0b9", "#f1c0a1"]);
  expect([sky("night").upper, sky("night").horizon]).toEqual(["#455a78", "#788ba9"]);
});

it("paints a fully covered pixel sky from upper colour to horizon", () => {
  const rows: Array<[number, number, string]> = [];
  const sky = postcardSky(new Date("2026-03-20T12:00:00Z"), 52.52, 13.405, "summer", "temperate", "evening");
  paintPostcardSky((_, y, __, height, colour) => rows.push([y, height, colour]), 270, 90, 50, sky);
  expect(rows).toHaveLength(12);
  expect(rows[0][2]).toBe(sky.upper);
  expect(rows.at(-1)?.[2]).toBe(sky.horizon);
  expect(rows.flatMap(([y, height]) => Array.from({ length: height }, (_, i) => y + i)))
    .toEqual(Array.from({ length: 90 }, (_, i) => i));
});

it("keeps minute-to-minute solar palette changes gradual in every featured city", () => {
  let greatestChange = 0;
  for (const [, , lat, lng] of publicFeaturedDestinations) {
    for (const start of [Date.UTC(2026, 2, 20), Date.UTC(2026, 5, 21), Date.UTC(2026, 11, 21)]) {
      let previous = postcardSky(new Date(start), lat, lng, "winter", "cold");
      for (let minute = 1; minute <= 1440; minute++) {
        const next = postcardSky(new Date(start + minute * 60_000), lat, lng, "winter", "cold");
        for (const colour of ["upper", "horizon", "cloud"] as const) {
          for (const offset of [1, 3, 5]) {
            const channel = (hex: string) => parseInt(hex.slice(offset, offset + 2), 16);
            greatestChange = Math.max(greatestChange, Math.abs(channel(previous[colour]) - channel(next[colour])));
          }
        }
        previous = next;
      }
    }
  }
  expect(greatestChange).toBeLessThanOrEqual(5);
});
