import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { illustratedScene } from "@/components/noticeglobe/illustrated-card";
import catalogue from "@/components/noticeglobe/illustrations.json";
import { publicFeaturedDestinations } from "@/lib/noticeglobe-featured";

describe("Noticeglobe illustrations", () => {
  it("uses a distinct dedicated home for every featured destination", () => {
    const ids = publicFeaturedDestinations.map(([name, country]) => {
      const row = catalogue.find(scene => scene.city === name && scene.country === country);
      expect(row).toBeDefined();
      const home = illustratedScene({ name, country }, "home", false);
      expect(home.art).toBe(row?.art);
      expect(existsSync(`public/brand/noticeglobe/illustrations/home-${home.art}.webp`)).toBe(true);
      expect(illustratedScene({ name, country }, "home", true).caption).toBe(row?.de.home[1]);
      return home.art;
    });
    expect(new Set(ids).size).toBe(35);
  });

  it("assigns each featured city different approved hosts and seekers, with balanced reuse", () => {
    const hostCounts = new Map<number, number>();
    const seekerCounts = new Map<number, number>();
    for (const [name, country] of publicFeaturedDestinations) {
      const place = { name, country };
      const { host } = illustratedScene(place, "home", false);
      const seeker = illustratedScene(place, "search", false);
      expect(host.art).not.toBe(seeker.art);
      expect(illustratedScene(place, "search", true).art).toBe(seeker.art);
      expect(catalogue.find(scene => scene.art === host.art)?.traveller?.[0]).toBe(host.title);
      expect(catalogue.find(scene => scene.art === seeker.art)?.traveller?.[1]).toBe(seeker.caption);
      for (const art of [host.art, seeker.art]) {
        expect(existsSync(`public/brand/noticeglobe/illustrations/traveller-${art}.webp`)).toBe(true);
      }
      hostCounts.set(host.art, (hostCounts.get(host.art) ?? 0) + 1);
      seekerCounts.set(seeker.art, (seekerCounts.get(seeker.art) ?? 0) + 1);
    }
    for (const counts of [hostCounts, seekerCounts]) {
      expect(counts.size).toBe(25);
      expect([...counts.values()].filter(count => count === 2)).toHaveLength(10);
    }
  });

  it("preserves character identity and caption between home and destination", () => {
    const berlin = { name: "Berlin", country: "DE" };
    const amsterdam = { name: "Amsterdam", country: "NL" };
    const home = illustratedScene(berlin, "home", false);
    const destination = illustratedScene(amsterdam, "search", false);
    expect(home.host).toEqual({ title: "Fritz", art: destination.art });
    expect(destination.title).toBe(home.host.title);
    expect(destination.caption).toBe("Looking for a home with respectable acoustics.");
  });

  it("uses canonical homes for aliases and stable art for places outside the catalogue", () => {
    expect(illustratedScene({ name: "München", country: "DE" }, "home", true).art).toBe(3);
    const place = { name: "Bremen", country: "DE" };
    for (const kind of ["home", "search"] as const) {
      expect(illustratedScene(place, kind, true).art).toBe(illustratedScene(place, kind, false).art);
    }
  });
});
