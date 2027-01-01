import { describe, expect, it } from "vitest";
import { homeSpot, isCrowded, mapLabels, mapPins, searchSpots, type Placed } from "../explore-map";

const home = { city: "Berlin", country: "DE", neighbourhood: "Kreuzberg", lat: 52.5, lng: 13.42, propertyDetails: null };
const at = (id: number, lat: number, lng: number, name = "Kreuzberg"): Placed => ({ id, spot: { name, lat, lng, kind: "area" } });
const size = { width: 60, height: 70 };

describe("where posts go on Explore's map", () => {
  it("uses the circle around a street, or else the middle of the neighbourhood", () => {
    expect(homeSpot({ ...home, propertyDetails: { aroundStreet: true } })).toEqual({ name: "Kreuzberg", lat: 52.5, lng: 13.42, kind: "street" });
    expect(homeSpot(home)).toEqual({ name: "Kreuzberg", lat: 52.4976, lng: 13.4119, kind: "area" });
    expect(homeSpot({ ...home, neighbourhood: null, area: "Kreuzberg, Berlin" })).toMatchObject({ name: "Kreuzberg", kind: "area" });
    expect(homeSpot({ ...home, neighbourhood: null, area: "Berlin" })).toMatchObject({ name: "Berlin", kind: "town" });
  });

  it("puts homes without a neighbourhood at the middle of their town", () => {
    expect(homeSpot({ ...home, neighbourhood: null })).toMatchObject({ name: "Berlin", lat: 52.5, lng: 13.42, kind: "town" });
    expect(homeSpot({ ...home, neighbourhood: null, city: "Potsdam", lat: 52.4, lng: 13.06 })).toMatchObject({ name: "Potsdam", kind: "town" });
  });

  it("puts a search in every neighbourhood it names", () => {
    const search = { city: "Berlin", country: "DE", cityLat: 52.52, cityLng: 13.405, areas: ["Mitte", "Neukölln"] };
    expect(searchSpots(search).map(spot => spot.name)).toEqual(["Mitte", "Neukölln"]);
    expect(searchSpots({ ...search, areas: [] })).toMatchObject([{ name: "Berlin", lat: 52.52, kind: "town" }]);
    expect(searchSpots({ ...search, areas: [], city: "Hamburg" })).toMatchObject([{ name: "Hamburg", kind: "town" }]);
  });
});

describe("labels and pins", () => {
  it("counts a post once per neighbourhood and moves labels apart", () => {
    const labels = mapLabels([at(1, 52.5, 13.4), at(1, 52.5, 13.4), at(2, 52.501, 13.4, "Mitte")], 10, { height: 38, room: 44 });
    expect(labels.map(label => label.ids)).toEqual([[2], [1]]);
    expect(Math.abs(labels[0].dy - labels[1].dy)).toBeGreaterThan(30);
  });

  it("sets posts at one point side by side and piles up what still overlaps", () => {
    expect(mapPins([at(1, 52.5, 13.4), at(2, 52.5, 13.4)], 13, size).map(pin => pin.dx)).toEqual([-30, 30]);
    const near = [at(1, 52.5, 13.4), at(2, 52.501, 13.4)];
    expect(mapPins(near, 11, size).map(pin => pin.posts.length)).toEqual([2]);
    expect(mapPins(near, 16, size)).toHaveLength(2);
  });

  it("makes one pile of more than four posts at the same point", () => {
    const pins = mapPins([1, 2, 3, 4, 5].map(id => at(id, 52.5, 13.4)), 15, size);
    expect(pins.map(pin => pin.posts.length)).toEqual([5]);
    expect(pins[0]).toMatchObject({ dx: 0, dy: 0 });
  });

  it("calls an area crowded only until the map is close enough", () => {
    const many = [0, 1, 2, 3, 4].map(id => at(id, 52.5 + id * .001, 13.4));
    expect(isCrowded(many, 12, size)).toBe(true);
    expect(isCrowded(many, 16, size)).toBe(false);
    expect(isCrowded([1, 2, 3, 4, 5].map(id => at(id, 52.5, 13.4)), 12, size)).toBe(false);
  });
});
