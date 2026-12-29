import { describe, expect, it } from "vitest";
import { boxAround } from "../geo";
import { destinationFor, destinationKey, noticeGlobeHubFor } from "../noticeglobe-destination-rules";
import { groupNoticeGlobeDestinations, featuredGlobeDestinations } from "../noticeglobe-destinations";
import type { GlobeCity } from "../noticeglobe";

function place(name: string, country: string, lat: number, lng: number): GlobeCity {
  return { name, country, lat, lng, label: name, bbox: boxAround(lat, lng), canonicalCentre: true,
    homes: 1, searches: 1, latestHomeAt: 1, latestSearchAt: 2 };
}

describe("NoticeGlobe destination discovery", () => {
  const berlin = place("Berlin", "DE", 52.52, 13.405);
  const district = place("Kreuzberg", "DE", 52.499, 13.403);
  const potsdam = place("Potsdam", "DE", 52.39, 13.06);
  const ubud = place("Ubud", "ID", -8.51, 115.26);
  const canggu = place("Canggu", "ID", -8.65, 115.13);
  const santaEulalia = place("Santa Eulària des Riu", "ES", 38.984, 1.534);
  const tuscanVillage = place("Monticchiello", "IT", 43.066, 11.727);
  const outside = place("Città della Pieve", "IT", 42.951, 12.003);
  const rural = place("Glenorchy", "NZ", -44.85, 168.39);

  it("uses explicit or boundary-based groups and keeps actual posting locations as filter scopes", () => {
    const groups = groupNoticeGlobeDestinations([berlin, district, potsdam, ubud, canggu, santaEulalia, tuscanVillage, outside, rural], new Map());
    expect(groups.map(group => group.name)).toEqual(["Berlin", "Bali", "Ibiza", "Tuscany"]);
    expect(groups[0].locations.map(location => location.names)).toEqual([["Berlin", "Kreuzberg"], ["Potsdam"]]);
    expect(groups[1].locations.map(location => location.name)).toEqual(["Canggu", "Ubud"]);
    expect(groups[1]).toMatchObject({ homes: 2, searches: 2 });
    expect(groups[3].locations[0].names).toEqual(["Monticchiello"]);
    expect(featuredGlobeDestinations(groups, false).map(hub => hub.name)).not.toContain(rural.name);
  });

  it("groups canonical suburbs and island towns without assigning remote or ambiguous locations", () => {
    const werder = place("Werder", "DE", 52.38, 12.94);
    const sanur = place("Sanur", "ID", -8.69, 115.26);
    const haarlem = place("Haarlem", "NL", 52.38, 4.64);
    expect(noticeGlobeHubFor(werder, new Map())?.name).toBe("Berlin");
    expect(noticeGlobeHubFor(sanur, new Map())?.name).toBe("Bali");
    expect(noticeGlobeHubFor(haarlem, new Map())?.name).toBe("Amsterdam");
    expect(noticeGlobeHubFor(haarlem, new Map(), false)).toBeUndefined();
    expect(noticeGlobeHubFor(rural, new Map())).toBeUndefined();
    expect(noticeGlobeHubFor(outside, new Map())).toBeUndefined();
    expect(noticeGlobeHubFor(ubud, new Map([[destinationKey(ubud), destinationKey(ubud)]]))).toBeUndefined();
    expect(noticeGlobeHubFor(berlin, new Map([[destinationKey(berlin), "DE:hamburg"]]))?.name).toBe("Hamburg");
  });

  it("supports an HQ override and avoids boundary assignment from rounded legacy coordinates", () => {
    const key = destinationKey(ubud);
    expect(destinationFor(ubud, new Map([[key, key]])).name).toBe("Ubud");
    expect(destinationFor(tuscanVillage, new Map(), false).name).toBe(tuscanVillage.name);
    expect(destinationFor(potsdam, new Map([[destinationKey(potsdam), "DE:berlin"]])).name).toBe("Berlin");
  });

  it("offers the curated parents publicly without exposing active subdivisions", () => {
    const publicPlaces = featuredGlobeDestinations([], true);
    expect(publicPlaces.some(place => place.name === "Tuscany")).toBe(true);
    expect(publicPlaces.every(place => place.locations.length === 0)).toBe(true);
  });

  it("has no pin for Uckermark and keeps its villages out of the Berlin group", () => {
    const villages = [place("Lychen", "DE", 53.213, 13.314), place("Angermünde", "DE", 53.018, 13.999), place("Uckermark", "DE", 53.19, 13.86)];
    expect(groupNoticeGlobeDestinations(villages, new Map())).toEqual([]);
    expect(featuredGlobeDestinations([], true).map(hub => hub.name)).not.toContain("Uckermark");
    // An HQ assignment saved while it had a pin must not break the globe.
    expect(noticeGlobeHubFor(villages[0], new Map([[destinationKey(villages[0]), "DE:uckermark"]]))).toBeUndefined();
    expect(destinationFor(potsdam, new Map()).name).toBe("Berlin");
  });
});
