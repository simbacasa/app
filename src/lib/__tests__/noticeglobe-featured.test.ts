import { describe, expect, it } from "vitest";
import { featuredDestinations, includeFeaturedDestinations, publicFeaturedDestinations, visibleNoticeGlobePinLimit } from "../noticeglobe-featured";
import { emptyNoticeGlobeCopy, noticeGlobePinKind } from "../noticeglobe-empty-state";
import { cityArtwork } from "@/components/noticeglobe/city-registry";
import { readPostPrefill } from "../post-prefill";

describe("featured NoticeGlobe destinations", () => {
  it("keeps all 20 cities discoverable without any listings and gives each its own scenery", () => {
    const featured = includeFeaturedDestinations([]);
    expect(featured).toHaveLength(visibleNoticeGlobePinLimit);
    expect(featured[0].name).toBe("Berlin");
    expect(featured.every(city => city.featured && city.homes === 0 && city.searches === 0)).toBe(true);
    expect(new Set(featured.map(city => cityArtwork(city.name, city.country, city.lat, city.lng).art)).size).toBe(featured.length);
  });

  it("reserves Kyoto and Naples for the public list and keeps them as member activity pins", () => {
    const publicCities = includeFeaturedDestinations([], true);
    expect(new Set(publicCities.map(city => cityArtwork(city.name, city.country, city.lat, city.lng).art)).size).toBe(35);
    expect(publicFeaturedDestinations).toHaveLength(35);
    expect(publicCities.filter(city => city.name === "Kyoto" || city.name === "Naples").map(city => city.name)).toEqual(["Kyoto", "Naples"]);
    const memberCities = includeFeaturedDestinations([]);
    expect(memberCities.some(city => city.name === "Kyoto" || city.name === "Naples")).toBe(false);
    const kyoto = publicCities.find(city => city.name === "Kyoto")!;
    expect(includeFeaturedDestinations([{ ...kyoto, homes: 1 }]).at(-1)).toMatchObject({ name: "Kyoto", featured: false, homes: 1 });
  });

  it("restores Rome and Los Angeles while keeping Vienna and Porto artwork searchable", () => {
    const list = includeFeaturedDestinations([]);
    expect(list.filter(city => city.name === "Rome" || city.name === "Los Angeles")).toHaveLength(2);
    expect(list.some(city => city.name === "Vienna" || city.name === "Porto")).toBe(false);
    expect(cityArtwork("Vienna", "AT", 48.21, 16.37).landmark).toBe(true);
    expect(cityArtwork("Porto", "PT", 41.16, -8.63).landmark).toBe(true);
  });

  it("uses the current activity of a featured city, including its local name, and keeps other cities discoverable", () => {
    const [berlin] = includeFeaturedDestinations([]);
    const munich = { ...berlin, name: "München", homes: 3, searches: 1 };
    const braga = { ...berlin, name: "Braga", country: "PT", featured: false, homes: 1 };
    const places = includeFeaturedDestinations([munich, braga]);
    expect(places).toHaveLength(featuredDestinations.length + 1);
    expect(places.filter(city => city.name === "Munich" || city.name === "München")).toEqual([{ ...munich, featured: true }]);
    expect(places.at(-1)).toEqual(braga);
    expect(includeFeaturedDestinations([]).find(city => city.name === "Munich")?.homes).toBe(0);
  });

  it("changes marker art with activity and offers only relevant publishing actions", () => {
    expect([noticeGlobePinKind(false, false), noticeGlobePinKind(true, false),
      noticeGlobePinKind(false, true), noticeGlobePinKind(true, true)]).toEqual(["featured", "home", "search", "both"]);
    expect(emptyNoticeGlobeCopy(false, "Kyoto", "home", false).actions.map(action => action.kind)).toEqual(["offer"]);
    expect(emptyNoticeGlobeCopy(false, "Kyoto", "search", false).actions.map(action => action.kind)).toEqual(["search"]);
    expect(emptyNoticeGlobeCopy(true, "Kyoto", "home", true).actions.map(action => action.kind)).toEqual(["offer", "search"]);
    expect(readPostPrefill(new URLSearchParams("city=Kyoto&country=JP&lat=35.02&lng=135.76"))).toMatchObject({
      city: "Kyoto", country: "JP", near: { lat: 35.02, lng: 135.76 },
    });
  });
});


it("has a dedicated landmark entry for every permanent public destination", () => {
  for (const [name, country, lat, lng] of publicFeaturedDestinations) {
    expect(cityArtwork(name, country, lat, lng), name).toMatchObject({ landmark: true });
  }
});
