import { describe, expect, it } from "vitest";
import { neighbourhoodSummary, placeChoices, searchesNeighbourhood } from "../explore-area";

const at = (name: string, country: string, lat: number, lng: number) =>
  ({ name, label: name, country, lat, lng, bbox: { south: 0, north: 1, west: 0, east: 1 }, names: [name] });
const berlin = { ...at("Berlin", "DE", 52.52, 13.4), kind: "city" as const, locations: [at("Berlin", "DE", 52.52, 13.4), at("Potsdam", "DE", 52.4, 13.06)] };
const bali = { ...at("Bali", "ID", -8.41, 115.19), kind: "region" as const, locations: [at("Canggu", "ID", -8.65, 115.13), at("Ubud", "ID", -8.51, 115.26)] };
const picked = (extra = "") => new URLSearchParams(`boardLat=1&boardLng=2&boardCity=x${extra}`);
const values = (options: { value: string }[]) => options.map(option => option.value);

describe("one question at a time once a place is chosen", () => {
  it("asks for neighbourhoods in a big city, never for a distance", () => {
    const choices = placeChoices({ city: "Berlin", country: "DE", destination: berlin, params: picked() });
    expect(choices.neighbourhoods).toContain("Kreuzberg");
    expect([choices.places, choices.distances]).toEqual([[], []]);
  });

  it("keeps a wider area from a link visible, so it can be taken off", () => {
    const radius = placeChoices({ city: "Berlin", country: "DE", params: picked("&radiusKm=25") });
    expect(radius.distances).toEqual([{ value: "", label: "Only Berlin" }, { value: "25", label: "Within 25 km" }]);
    const globe = placeChoices({ city: "Berlin", country: "DE", destination: berlin, params: picked("&boardDestination=1") });
    expect([globe.around?.label, globe.reach, globe.distances]).toEqual(["Berlin & surroundings", "around", []]);
  });

  it("offers a big city's surroundings only when someone posted there", () => {
    const ask = (postsAround: boolean) => placeChoices({ city: "Berlin", country: "DE", destination: berlin, postsAround, params: picked() });
    expect([ask(true).around?.label, ask(true).reach, ask(true).distances]).toEqual(["Berlin & surroundings", "", []]);
    expect(ask(false).around).toBeUndefined();
  });

  it("offers a big city without neighbourhoods only distances, so nothing is said twice", () => {
    const hamburg = { ...at("Hamburg", "DE", 53.55, 9.99), kind: "city" as const, locations: [at("Hamburg", "DE", 53.55, 9.99), at("Ahrensburg", "DE", 53.68, 10.23)] };
    const ask = (extra = "") => placeChoices({ city: "Hamburg", country: "DE", destination: hamburg, postsAround: true, params: picked(extra) });
    expect(values(ask().distances)).toEqual(["", "10", "25", "50", "100"]);
    expect(values(ask("&boardDestination=1").distances)).toEqual(["", "around", "10", "25", "50", "100"]);
  });

  it("asks for a distance around a smaller place", () => {
    const choices = placeChoices({ city: "Ubud", country: "ID", params: picked() });
    expect(choices.distances[0].label).toBe("Only Ubud");
    expect(values(choices.distances)).toEqual(["", "10", "25", "50", "100"]);
    expect([choices.neighbourhoods, choices.places]).toEqual([[], []]);
  });

  it("lists an island's places first and asks for a distance around the chosen one", () => {
    const whole = placeChoices({ city: "Bali", country: "ID", destination: bali, params: picked("&boardDestination=1") });
    expect(whole.places.map(place => place.label)).toEqual(["All of Bali", "Canggu", "Ubud"]);
    expect(whole.distances).toEqual([]);
    const town = placeChoices({ city: "Bali", country: "ID", destination: bali, params: picked(`&boardDestination=1&boardDestinationArea=${whole.places[2].value}`) });
    expect(town.distances[0].label).toBe("Only Ubud");
    expect(town.position).toEqual({ lat: "-8.51", lng: "115.26" });
  });

  it("asks nothing before a place is chosen", () => {
    const choices = placeChoices({ city: "", params: new URLSearchParams() });
    expect([choices.neighbourhoods, choices.places, choices.distances]).toEqual([[], [], []]);
  });

  it("says that an own search also covers places close by", () => {
    const choices = placeChoices({ city: "Erfurt", country: "DE", params: new URLSearchParams("city=Erfurt&bbox=1,2,3,4&lat=1&lng=2&mine=3") });
    expect(choices.reach).toBe("nearby");
  });
});

it("finds people who are open to any neighbourhood", () => {
  const kreuzberg = new Set(["kreuzberg"]);
  expect(searchesNeighbourhood([], kreuzberg)).toBe(true);
  expect(searchesNeighbourhood(["Kreuzberg"], kreuzberg)).toBe(true);
  expect(searchesNeighbourhood(["Mitte"], kreuzberg)).toBe(false);
  expect(searchesNeighbourhood(["Mitte"], new Set())).toBe(true);
});

it("names one neighbourhood and counts several", () => {
  expect(neighbourhoodSummary(["Mitte"])).toBe("Mitte");
  expect(neighbourhoodSummary(["Mitte", "Wedding"])).toBe("2 neighbourhoods");
});
