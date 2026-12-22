import { illustratedOfferArtwork, illustratedOfferLabel } from "@/lib/sharing-illustration";

export function IllustratedHomeOffer({ city, country, aspect = "aspect-[4/3]", compact = false }: {
  city?: string; country?: string; aspect?: string; compact?: boolean;
}) {
  return <figure className="min-w-0">
    <img alt="" src={illustratedOfferArtwork(city, country)} loading="lazy"
      className={`block w-full bg-paper object-contain ${aspect}`} />
    <figcaption className={`px-1 pt-1 leading-tight text-ink-muted ${compact ? "text-[0.625rem]" : "text-xs"}`}>{illustratedOfferLabel}</figcaption>
  </figure>;
}
