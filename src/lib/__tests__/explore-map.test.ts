import { describe, expect, it } from "vitest";
import { homeSpot, mapLabels, keepFree, mapPins, pinPrice, searchSpots, type Placed } from "../explore-map";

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

  it("gives everyone searching in a town the same pin", () => {
    const search = { town: "Berlin", lat: 52.52, lng: 13.4, outside: false };
    const spots = searchSpots([{ ...search, id: 1 }, { ...search, id: 2, lat: 52.5 }, { id: 3, town: "Potsdam", lat: 52.4, lng: 13.06, outside: true }]);
    expect(spots.get(2)).toEqual({ name: "Berlin", lat: 52.52, lng: 13.4, kind: "town" });
    expect(spots.get(2)).toBe(spots.get(1));
    expect(spots.get(3)).toMatchObject({ name: "Potsdam", outside: true });
  });
});

describe("labels and pins", () => {
  it("counts a post once per neighbourhood and moves labels apart", () => {
    const labels = mapLabels([at(1, 52.5, 13.4), at(1, 52.5, 13.4), at(2, 52.501, 13.4, "Mitte")], 10, { height: 38, room: 44 });
    expect(labels.map(label => label.ids)).toEqual([[2], [1]]);
    expect(Math.abs(labels[0].dy - labels[1].dy)).toBeGreaterThan(30);
  });

  const sizes = [{ height: 56, room: 24 }, { width: 82, height: 94 }] as const;
  const photos = (posts: Placed[], zoom: number) => mapLabels(posts, zoom, ...sizes).filter(label => label.photos).map(label => label.name).sort();

  it("shows photos wherever they fit, and a pin only where they don't", () => {
    const edge = [at(1, 52.5, 13.2, "Spandau"), at(2, 52.5, 13.2, "Spandau")];
    const centre = [3, 4, 5, 6].map(id => at(id, 52.52, 13.4, "Mitte")).concat(at(7, 52.525, 13.405, "Wedding"));
    expect(photos([...edge, ...centre], 11)).toEqual(["Spandau"]);
    expect(photos([...edge, at(7, 52.525, 13.405, "Wedding")], 11)).toEqual(["Spandau", "Wedding"]);
  });

  it("doesn't let photos come and go while someone zooms", () => {
    const posts = Array.from({ length: 40 }, (_, id) => at(id, 52.45 + (id % 23 * 7 % 13) * .01, 13.3 + (id % 23 * 5 % 17) * .012, `Area ${id % 23}`));
    const steps = Array.from({ length: 24 }, (_, step) => new Set(photos(posts, 9 + step / 8)));
    for (const name of new Set(posts.map(post => post.spot.name))) {
      const changes = steps.filter((shown, step) => step > 0 && shown.has(name) !== steps[step - 1].has(name)).length;
      expect(changes).toBeLessThanOrEqual(1);
    }
    expect(steps.at(-1)!.size).toBeGreaterThan(3);
  });

  it("sets a few posts side by side where they would cover each other", () => {
    expect(mapPins([at(1, 52.5, 13.4), at(2, 52.5, 13.4)], 13, size).map(pin => pin.dx)).toEqual([-30, 30]);
    const near = [at(1, 52.5, 13.4), at(2, 52.501, 13.4)];
    expect(mapPins(near, 11, size).map(pin => pin.dx)).toEqual([-30, 30]);
    expect(mapPins(near, 16, size).map(pin => [pin.lat, pin.dx])).toEqual([[52.5, 0], [52.501, 0]]);
  });

  it("makes one pile of more than four posts at the same point", () => {
    const pins = mapPins([1, 2, 3, 4, 5].map(id => at(id, 52.5, 13.4)), 15, size);
    expect(pins.map(pin => pin.posts.length)).toEqual([5]);
    expect(pins[0]).toMatchObject({ dx: 0, dy: 0 });
  });
});

it("moves photos away from the pin of the open home", () => {
  const pin = (id: number, lng: number, open = false) => ({ key: String(id), lat: 52.52, lng, dx: 0, dy: open ? -18 : 0, posts: [{ id, spot: { name: "Mitte", lat: 52.52, lng, kind: "street" as const } }] });
  const size = { width: 94, height: 84 };
  const [open, near, away] = keepFree([pin(1, 13.4, true), pin(2, 13.405), pin(3, 13.6)], 1, 13, size);
  expect(open).toMatchObject({ dx: 0, dy: -18 });
  expect([near.dx, near.dy].filter(Boolean)).toHaveLength(1);
  expect(away).toMatchObject({ dx: 0, dy: 0 });
  expect(keepFree([near], undefined, 13, size)).toEqual([near]);
});

describe("the price below a photo", () => {
  it("says what it is for unless it is per month", () => {
    expect(["€1,170 / month", "€80 / night", "€387 / week", "≈ €90 / night", "€690 total · 27 Feb to 13 Mar 2027", null].map(pinPrice))
      .toEqual(["€1,170", "€80/night", "€387/week", "≈ €90/night", "€690 total", undefined]);
  });
});
