import { expect, it } from "vitest";
import { publicFeaturedDestinations } from "@/lib/noticeglobe-featured";
import { cityArtwork } from "./city-registry";
import { collectionFinishes, paintCollectionDetails } from "./collection-details";
import { postcardLionPose } from "./postcard-frame";

it("gives each of the 30 additional public postcards a unique, finite native-grid drawing", () => {
  const references = new Set(["Berlin", "Lisbon", "Kyoto", "Cape Town", "New York"]);
  const signatures = new Set<string>();
  for (const [name, country, lat, lng] of publicFeaturedDestinations) {
    if (references.has(name)) continue;
    const { art } = cityArtwork(name, country, lat, lng);
    expect(collectionFinishes[art], name).toBeDefined();
    for (const light of ["day", "night"] as const) {
      for (const season of ["spring", "summer", "autumn", "winter"] as const) {
        const blocks: unknown[] = [];
        paintCollectionDetails((x, y, w, h, colour) => {
          expect(Number.isInteger(x) && Number.isInteger(y) && w > 0 && h > 0, name).toBe(true);
          blocks.push([x, y, w, h, colour]);
        }, art, light, season);
        if (light === "day" && season === "spring") signatures.add(JSON.stringify(blocks));
      }
    }
  }
  expect(signatures.size).toBe(30);
});

it("keeps the standing and walking lion on the Sydney promenade", () => {
  const city = cityArtwork("Sydney", "AU", -33.87, 151.21);
  for (const time of [180, 880, 1160, 2500, 3680]) {
    const pose = postcardLionPose(city, time);
    expect(pose.top + (pose.row === 6 ? 35 : 38)).toBe(77);
  }
});

it("uses the same local landscape palette in the catalogue and live renderer", async () => {
  const { representativePostcardSeason } = await import("./review-seasons");
  const { postcardSeason } = await import("./postcard-world");
  const july = new Date(Date.UTC(2026, 6, 15, 12));
  expect(representativePostcardSeason("Nairobi", "KE", -1.29, 36.82, 4, july).season).toBe("dry");
  expect(postcardSeason(july, "Africa/Nairobi", -1.29, 36.82, "tropical", "Nairobi")).toBe("dry");
  expect(postcardSeason(july, "Asia/Singapore", 1.35, 103.82, "tropical", "Singapore")).toBe("dry");
  expect(postcardSeason(new Date("2026-12-15T12:00Z"), "Asia/Singapore", 1.35, 103.82, "tropical", "Singapore")).toBe("lush");
});
