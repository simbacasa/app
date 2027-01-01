import { homeTypeCopy } from "@/lib/home-type-copy";
import { homeCare, retainedHomeFeatures, type HomeCare, type PropertyDetails } from "./property-details";

export const homeTypes = {
  whole_flat: homeTypeCopy.en.options.whole_flat,
  shared: homeTypeCopy.en.options.shared,
} as const;

export type HomeType = keyof typeof homeTypes;
export const filterableAmenities = retainedHomeFeatures;
export type Amenity = typeof filterableAmenities[number];

export const additionalFilterKeys = [
  "maxPrice", "budgetUnit", "guests", "roomType", "furnished",
  "utilities", "smokeFree", "anmeldung", "pets", "flintaOnly", "amenities", "care", "swap",
] as const;

export function readHomeTypes(raw?: string | null): HomeType[] {
  return (Object.keys(homeTypes) as HomeType[]).filter(type => raw?.split("|").includes(type));
}

export function readAmenities(raw?: string | null): Amenity[] {
  return filterableAmenities.filter(key => raw?.split("|").includes(key));
}

export function readCare(raw?: string | null): HomeCare[] {
  return homeCare.filter(key => raw?.split("|").includes(key));
}

/** Any of the chosen animals will do, and plants come on top. */
export function careGroups(care: HomeCare[] = []): HomeCare[][] {
  return [care.filter(key => key !== "plants"), care.filter(key => key === "plants")].filter(group => group.length);
}

export type HomePreferences = { furnished: boolean; utilities: boolean; smokeFree?: boolean; amenities: Amenity[]; care?: HomeCare[] };

export function matchesHomePreferences(home: {
  propertyDetails: PropertyDetails | null;
  utilitiesIncluded: boolean | null;
}, preferences: HomePreferences) {
  return (!preferences.furnished || home.propertyDetails?.furnishing === "Furnished")
    && (!preferences.smokeFree || home.propertyDetails?.smoking === "Not allowed")
    && (!preferences.utilities || home.utilitiesIncluded === true)
    && careGroups(preferences.care).every(group => group.some(care => home.propertyDetails?.care?.includes(care)))
    && preferences.amenities.every(amenity => home.propertyDetails?.amenities.includes(amenity));
}

export function readHomePreferences(raw: Record<string, unknown>): HomePreferences {
  const care = readCare(typeof raw.care === "string" ? raw.care : null);
  return {
    furnished: raw.furnished === "1",
    utilities: raw.utilities === "1",
    ...(raw.smokeFree === "1" ? { smokeFree: true } : {}),
    ...(care.length ? { care } : {}),
    amenities: readAmenities(typeof raw.amenities === "string" ? raw.amenities : null),
  };
}

export type AccommodationRequirements = {
  needsAnmeldung?: boolean;
  withPets?: boolean;
  flintaOnly?: boolean;
};

export type AccommodationCapabilities = {
  anmeldung?: boolean | null;
  petsAllowed?: boolean | null;
  flintaOnly?: boolean | null;
};

export function meetsAccommodationRequirements(
  home: AccommodationCapabilities,
  search: AccommodationRequirements,
) {
  return (!search.needsAnmeldung || home.anmeldung === true)
    && (!search.withPets || home.petsAllowed === true)
    && (!search.flintaOnly || home.flintaOnly === true);
}
