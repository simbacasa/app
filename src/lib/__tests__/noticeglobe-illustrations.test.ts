import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { illustratedScene } from "@/components/noticeglobe/illustrated-card";
import catalogue from "@/components/noticeglobe/illustrations.json";
import pride from "@/components/noticeglobe/pride-city-assignments.json";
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

  it("uses each approved lion once as host and once as seeker across the featured cities", () => {
    const hosts = new Set<string>();
    const seekers = new Set<string | number>();
    expect(pride).toHaveLength(35);
    expect(new Set(pride.map(lion => `${lion.sheet}:${lion.tile}`)).size).toBe(35);
    for (const [name, country] of publicFeaturedDestinations) {
      const place = { name, country };
      const host = illustratedScene(place, "home", false).host;
      const seeker = illustratedScene(place, "search", false);
      const german = illustratedScene(place, "search", true);
      const approvedHost = pride.find(lion => lion.homeCity === name);
      const approvedSeeker = pride.find(lion => lion.searchCity === name);
      expect(host).toEqual({ art: approvedHost?.id, title: approvedHost?.name });
      expect(seeker.art).toBe(approvedSeeker?.id);
      expect(seeker.title).toBe(approvedSeeker?.name);
      expect(seeker.caption).toBe(approvedSeeker?.caption);
      expect(german.art).toBe(seeker.art);
      expect(german.caption).toBe(approvedSeeker?.captionDe);
      expect(host.art).not.toBe(seeker.art);
      for (const art of [host.art, seeker.art]) {
        expect(existsSync(`public/brand/noticeglobe/illustrations/${art}.webp`)).toBe(true);
      }
      hosts.add(host.art);
      seekers.add(seeker.art);
    }
    expect(hosts.size).toBe(35);
    expect(seekers).toEqual(hosts);
  });

  it("preserves character identity and caption between home and destination", () => {
    const berlin = { name: "Berlin", country: "DE" };
    const amsterdam = { name: "Amsterdam", country: "NL" };
    const home = illustratedScene(berlin, "home", false);
    const destination = illustratedScene(amsterdam, "search", false);
    expect(home.host).toEqual({ title: "Oskar", art: destination.art });
    expect(home.caption).toBe("The phone has a cord. How refreshing.");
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
