import { z } from "zod";

export const amenityLabels = {
  wifi: "Wi-Fi",
  washer: "Washing machine",
  workspace: "Workspace",
  balcony: "Balcony",
  garden: "Garden access",
  bathtub: "Bathtub",
  terrace: "Terrace",
  elevator: "Elevator",
  dishwasher: "Dishwasher",
  accessibleEntrance: "Accessible entrance",
  stepFreeEntrance: "Step-free entrance",
} as const;

export const retainedHomeFeatures = ["wifi", "workspace", "elevator", "stepFreeEntrance", "balcony", "bathtub", "washer", "dishwasher", "terrace", "garden"] as const;
export type HomeAmenity = typeof retainedHomeFeatures[number];
export const homeAmenitySchema = z.enum(retainedHomeFeatures);

export const furnishingOptions = ["Furnished", "Partly furnished", "Unfurnished"] as const;
export const indoorSmokingOptions = ["Allowed", "Not allowed"] as const;
export const petPolicies = ["welcome", "by_agreement", "not_allowed"] as const;

/** What a guest looks after while they stay. */
export const careLabels = { cat: "Comes with a cat", dog: "Comes with a dog", pet: "Comes with a pet", plants: "Plants to water" } as const;
export type HomeCare = keyof typeof careLabels;
export const homeCare = Object.keys(careLabels) as HomeCare[];
/** The same as ticks, where the cat and the dog stand right beside it. */
export const careChoices = { ...careLabels, pet: "Another animal" } as const;

/** One line for each thing to look after, in the host's own words for another animal. */
export function careLines(details: Pick<PropertyDetails, "care" | "animal"> | null | undefined) {
  const animal = details?.animal?.trim();
  return (details?.care ?? []).map(key => ({
    key, text: key === "pet" && animal ? `Comes with ${animal[0].toLowerCase()}${animal.slice(1)}` : careLabels[key],
  }));
}

export type CoverFraming = { x: number; y: number };

const coverFramingSchema = z.object({ x: z.number().int().min(0).max(100), y: z.number().int().min(0).max(100) });
export const photoFramingsSchema = z.record(z.string().max(512), coverFramingSchema)
  .refine(framings => Object.keys(framings).length <= 12);

export type PhotoFramings = Record<string, CoverFraming>;

export function retainedPhotoFramings(keys: string[], framings?: PhotoFramings, cover?: CoverFraming | null): PhotoFramings {
  return Object.fromEntries(keys.flatMap((key, index) => {
    const framing = index === 0 && cover !== undefined ? cover : Object.hasOwn(framings ?? {}, key) ? framings?.[key] : undefined;
    return framing ? [[key, framing]] : [];
  }));
}

export function reorderGallery(keys: string[], from: number, to: number) {
  if (from < 1 || to < 1 || from >= keys.length || to >= keys.length || from === to) return keys;
  const reordered = [...keys];
  const [photo] = reordered.splice(from, 1);
  reordered.splice(to, 0, photo);
  return reordered;
}

export function coverPosition(framing?: CoverFraming | null) {
  return framing ? `${framing.x}% ${framing.y}%` : undefined;
}

export const propertyDetailsSchema = z.object({
  sizeSqm: z.number().positive().max(10_000).nullable(),
  bedrooms: z.number().int().min(0).max(100).nullable(),
  furnishing: z.enum(furnishingOptions).nullable(),
  smoking: z.enum(["Allowed", "Not allowed", "Ask me"]).nullable(),
  registrationPossible: z.boolean().nullable().optional(),
  registrationByArrangement: z.literal(true).optional(),
  petPolicy: z.enum(petPolicies).nullable().optional(),
  care: z.array(z.enum(["cat", "dog", "pet", "plants"])).max(4).optional(),
  /** Which other animal, as the host writes it. */
  animal: z.string().trim().max(40).optional(),
  floor: z.string().trim().max(40).nullable(),
  sharedLiving: z.string().trim().max(500).nullable(),
  amenities: z.array(z.enum([...retainedHomeFeatures, "accessibleEntrance"])).max(retainedHomeFeatures.length + 1),
  coverFraming: coverFramingSchema.nullish(),
  photoFramings: photoFramingsSchema.optional(),
  featureFlags: z.partialRecord(homeAmenitySchema, z.boolean().nullable()).optional(),
});

export type PropertyDetails = z.infer<typeof propertyDetailsSchema> & {
  /** Set by the server only: the home's lat and lng are the middle of the circle around its street. */
  aroundStreet?: true;
};

export const emptyPropertyDetails: PropertyDetails = {
  sizeSqm: null, bedrooms: null, furnishing: null, smoking: null,
  floor: null, sharedLiving: null, amenities: [],
};

export function describeProperty(details: PropertyDetails | null) {
  if (!details) return [];
  return [
    details.sizeSqm === null ? null : `${details.sizeSqm} m²`,
    details.bedrooms === null ? null : `${details.bedrooms} ${details.bedrooms === 1 ? "bedroom" : "bedrooms"}`,
    details.furnishing,
    details.smoking ? `Smoking: ${details.smoking.toLowerCase()}` : null,
    details.floor ? `Floor: ${details.floor}` : null,
  ].filter((value): value is string => value !== null);
}

export function mergeTypedHomeFeatures(
  legacy: PropertyDetails | null,
  row: Record<HomeAmenity, boolean | null> & { furnishing: PropertyDetails["furnishing"] },
): PropertyDetails | null {
  if (!legacy && !row.furnishing && retainedHomeFeatures.every(key => row[key] === null)) return null;
  const featureFlags: PropertyDetails["featureFlags"] = {};
  const amenities = (legacy?.amenities ?? []).filter(amenity => !retainedHomeFeatures.some(key => key === amenity));
  for (const key of retainedHomeFeatures) {
    const confirmed = row[key] ?? legacy?.featureFlags?.[key] ?? (legacy?.amenities.includes(key) ? true : null);
    featureFlags[key] = confirmed;
    if (confirmed === true) amenities.push(key);
  }
  return { ...(legacy ?? emptyPropertyDetails), furnishing: row.furnishing ?? legacy?.furnishing ?? null, amenities, featureFlags };
}
