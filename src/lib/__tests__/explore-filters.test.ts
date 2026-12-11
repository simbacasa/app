import { describe, expect, it } from "vitest";
import { matchesHomePreferences, readHomePreferences, readHomeTypes } from "../explore-filters";
import { emptyPropertyDetails } from "../property-details";

describe("Explore filters", () => {
  it("accepts legacy single types and multiple supported types", () => {
    expect(readHomeTypes("shared")).toEqual(["shared"]);
    expect(readHomeTypes("shared|whole_flat|shared|private_room")).toEqual(["whole_flat", "shared"]);
    expect(readHomeTypes("")).toEqual([]);
  });

  it("ignores retired amenities and requires confirmed retained amenities", () => {
    const preferences = readHomePreferences({ furnished: "1", amenities: "wifi|washer|wifi|unknown" });
    expect(preferences.amenities).toEqual(["wifi"]);
    expect(matchesHomePreferences({
      utilitiesIncluded: null,
      propertyDetails: { ...emptyPropertyDetails, furnishing: "Furnished", amenities: ["washer"] },
    }, preferences)).toBe(false);
    expect(matchesHomePreferences({
      utilitiesIncluded: null,
      propertyDetails: { ...emptyPropertyDetails, furnishing: "Furnished", amenities: ["wifi", "washer"] },
    }, preferences)).toBe(true);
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
