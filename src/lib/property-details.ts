import { z } from "zod";

export const amenityLabels = {
  wifi: "Wi-Fi",
  washer: "Washing machine",
  workspace: "Workspace",
  balcony: "Balcony",
  garden: "Garden",
  elevator: "Elevator",
  dishwasher: "Dishwasher",
  accessibleEntrance: "Accessible entrance",
} as const;

export const propertyDetailsSchema = z.object({
  sizeSqm: z.number().positive().max(10_000).nullable(),
  bedrooms: z.number().int().min(0).max(100).nullable(),
  furnishing: z.enum(["Furnished", "Partly furnished", "Unfurnished"]).nullable(),
  smoking: z.enum(["Allowed", "Not allowed", "Ask me"]).nullable(),
  floor: z.string().trim().max(40).nullable(),
  sharedLiving: z.string().trim().max(500).nullable(),
  amenities: z.array(z.enum(["wifi", "washer", "workspace", "balcony", "garden", "elevator", "dishwasher", "accessibleEntrance"])).max(8),
});

export type PropertyDetails = z.infer<typeof propertyDetailsSchema>;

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
    details.smoking ? `Smoking · ${details.smoking.toLowerCase()}` : null,
    details.floor ? `Floor · ${details.floor}` : null,
  ].filter((value): value is string => value !== null);
}
