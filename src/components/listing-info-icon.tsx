import { Icon, type IconName } from "@/components/v3/kit";
import type { PropertyDetails } from "@/lib/property-details";

const featureIcons = ["armchair", "bedrooms", "floor-plan", "floor-level", "paw", "document", "smoking", "smoke-free", "dishwasher", "garden", "step-free",
  "utilities", "costs", "swap", "preferences", "plant", "radiator", "bin", "key", "pot"] as const;
type FeatureIcon = typeof featureIcons[number];
const isFeatureIcon = (name: string): name is FeatureIcon => featureIcons.some(icon => icon === name);

type ListingInfoName = "location" | "dates" | "home-type" | "people" | "capacity" | "money" | FeatureIcon;

export type ListingFactIconName = IconName | "pixel-house" | ListingInfoName | "text-only";

export const amenityFactIcons = {
  wifi: "wifi", workspace: "workspace", elevator: "elevator", stepFreeEntrance: "step-free",
  balcony: "balcony", terrace: "balcony", bathtub: "bath", washer: "washer",
  dishwasher: "dishwasher", garden: "garden", accessibleEntrance: "access",
} satisfies Record<PropertyDetails["amenities"][number], ListingFactIconName>;

export function ListingInfoIcon({ name, className = "" }: { name: ListingInfoName; className?: string }) {
  // The approved PNGs are kept at their original resolution and colours.
  // The coin carries the lion from the globe pins in finer pixels, so it is scaled smoothly.
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={`/icons/listing-information/${name}.png`} alt="" aria-hidden="true"
    width={24} height={24} className={`size-6 shrink-0 object-contain ${name === "money" ? "" : "[image-rendering:pixelated]"} ${className}`} />;
}

export function ListingFactIcon({ name, className = "" }: { name: ListingFactIconName; className?: string }) {
  if (isFeatureIcon(name)) return <ListingInfoIcon name={name} className={className} />;
  switch (name) {
    case "text-only": return null;
    case "location":
    case "dates":
    case "home-type": return <ListingInfoIcon name={name} className={className} />;
    case "pin": return <ListingInfoIcon name="location" className={className} />;
    case "calendar": return <ListingInfoIcon name="dates" className={className} />;
    case "house":
    case "pixel-house": return <ListingInfoIcon name="home-type" className={className} />;
    case "capacity": return <ListingInfoIcon name="capacity" className={className} />;
    case "people": return <ListingInfoIcon name="people" className={className} />;
    case "money": return <ListingInfoIcon name="money" className={className} />;
    default: return <Icon name={name} className={`size-4 shrink-0 text-petrol ${className}`} />;
  }
}
