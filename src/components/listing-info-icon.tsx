import { Icon, type IconName } from "@/components/v3/kit";

type ListingInfoName = "location" | "dates" | "home-type" | "people" | "capacity";

export type ListingFactIconName = IconName | "pixel-house" | "capacity";

export function ListingInfoIcon({ name, className = "" }: { name: ListingInfoName; className?: string }) {
  // The approved PNGs are kept at their original resolution and colours.
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={`/icons/listing-information/${name}.png`} alt="" aria-hidden="true"
    width={24} height={24} className={`size-6 shrink-0 object-contain [image-rendering:pixelated] ${className}`} />;
}

export function ListingFactIcon({ name, className = "" }: { name: ListingFactIconName; className?: string }) {
  switch (name) {
    case "pin": return <ListingInfoIcon name="location" className={className} />;
    case "calendar": return <ListingInfoIcon name="dates" className={className} />;
    case "house":
    case "pixel-house": return <ListingInfoIcon name="home-type" className={className} />;
    case "capacity": return <ListingInfoIcon name="capacity" className={className} />;
    case "people": return <ListingInfoIcon name="people" className={className} />;
    default: return <Icon name={name} className={`size-4 shrink-0 text-petrol ${className}`} />;
  }
}
