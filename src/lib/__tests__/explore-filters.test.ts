import { describe, expect, it } from "vitest";
import { matchesHomePreferences, readHomePreferences, readHomeTypes } from "../explore-filters";
import { careLines, emptyPropertyDetails } from "../property-details";

describe("Explore filters", () => {
  it("accepts legacy single types and multiple supported types", () => {
    expect(readHomeTypes("shared")).toEqual(["shared"]);
    expect(readHomeTypes("shared|whole_flat|shared|private_room")).toEqual(["whole_flat", "shared"]);
    expect(readHomeTypes("")).toEqual([]);
  });

  it("ignores unknown keys and requires confirmed selected amenities", () => {
    const preferences = readHomePreferences({ furnished: "1", amenities: "wifi|washer|wifi|unknown" });
    expect(preferences.amenities).toEqual(["wifi", "washer"]);
    expect(matchesHomePreferences({
      utilitiesIncluded: null,
      propertyDetails: { ...emptyPropertyDetails, furnishing: "Furnished", amenities: ["washer"] },
    }, preferences)).toBe(false);
    expect(matchesHomePreferences({
      utilitiesIncluded: null,
      propertyDetails: { ...emptyPropertyDetails, furnishing: "Furnished", amenities: ["wifi", "washer"] },
    }, preferences)).toBe(true);
  });

  it("accepts each expanded amenity and requires explicit availability", () => {
    const preferences = readHomePreferences({ amenities: "balcony|bathtub|washer|dishwasher|terrace|garden" });
    expect(preferences.amenities).toHaveLength(6);
    expect(matchesHomePreferences({
      utilitiesIncluded: null,
      propertyDetails: { ...emptyPropertyDetails, amenities: preferences.amenities },
    }, preferences)).toBe(true);
    expect(matchesHomePreferences({
      utilitiesIncluded: null,
      propertyDetails: { ...emptyPropertyDetails, amenities: preferences.amenities.slice(1) },
    }, preferences)).toBe(false);
  });

  it("requires confirmed facts and accepts unspecified facts when no filter is applied", () => {
    const unknown = { propertyDetails: null, utilitiesIncluded: null };
    expect(matchesHomePreferences(unknown, readHomePreferences({}))).toBe(true);
    expect(matchesHomePreferences(unknown, readHomePreferences({ furnished: "1" }))).toBe(false);
    expect(matchesHomePreferences(unknown, readHomePreferences({ amenities: "wifi" }))).toBe(false);
    const utilities = readHomePreferences({ utilities: "1" });
    expect(matchesHomePreferences(unknown, utilities)).toBe(false);
    expect(matchesHomePreferences({ ...unknown, utilitiesIncluded: false }, utilities)).toBe(false);
    expect(matchesHomePreferences({ ...unknown, utilitiesIncluded: true }, utilities)).toBe(true);
  });
});

it("takes any of the chosen animals, and asks for plants on top", () => {
  const home = (care: ("cat" | "dog" | "pet" | "plants")[]) => ({ utilitiesIncluded: null, propertyDetails: { ...emptyPropertyDetails, care } });
  const wants = (care: string) => readHomePreferences({ care });
  expect(matchesHomePreferences(home(["dog"]), wants("cat|dog"))).toBe(true);
  expect(matchesHomePreferences(home(["pet"]), wants("cat|dog"))).toBe(false);
  expect(matchesHomePreferences(home(["dog"]), wants("dog|plants"))).toBe(false);
  expect(matchesHomePreferences(home(["dog", "plants"]), wants("cat|dog|plants"))).toBe(true);
  expect(matchesHomePreferences(home([]), wants("lion"))).toBe(true);
});

it("names another animal in the host's words", () => {
  const texts = (animal?: string) => careLines({ care: ["cat", "pet"], animal }).map(({ text }) => text);
  expect(texts("Two rabbits")).toEqual(["Comes with a cat", "Comes with two rabbits"]);
  expect(texts(" ")).toEqual(["Comes with a cat", "Comes with a pet"]);
});
