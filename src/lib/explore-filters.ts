import { amenityLabels, type PropertyDetails } from "./property-details";

export const homeTypes = {
  whole_flat: "Entire apartment",
  shared: "Room in a shared flat",
} as const;

export type HomeType = keyof typeof homeTypes;
export type Amenity = keyof typeof amenityLabels;

export const additionalFilterKeys = [
  "maxPrice", "budgetUnit", "guests", "roomType", "furnished",
  "utilities", "anmeldung", "pets", "flintaOnly", "amenities", "swap",
] as const;

export function readHomeTypes(raw?: string | null): HomeType[] {
  return (Object.keys(homeTypes) as HomeType[]).filter(type => raw?.split("|").includes(type));
}

export function readAmenities(raw?: string | null): Amenity[] {
  return (Object.keys(amenityLabels) as Amenity[]).filter(key => raw?.split("|").includes(key));
}

export type HomePreferences = { furnished: boolean; utilities: boolean; amenities: Amenity[] };

export function matchesHomePreferences(home: {
  propertyDetails: PropertyDetails | null;
  utilitiesIncluded: boolean | null;
}, preferences: HomePreferences) {
  return (!preferences.furnished || home.propertyDetails?.furnishing === "Furnished")
    && (!preferences.utilities || home.utilitiesIncluded === true)
    && preferences.amenities.every(amenity => home.propertyDetails?.amenities.includes(amenity));
}

export function readHomePreferences(raw: Record<string, unknown>): HomePreferences {
  return {
    furnished: raw.furnished === "1",
    utilities: raw.utilities === "1",
    amenities: readAmenities(typeof raw.amenities === "string" ? raw.amenities : null),
  };
}
