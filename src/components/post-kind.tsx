import { PixelIcon } from "@/components/brand/v2/analog";
/**
 * Offer or search: the one thing that differs between the two kinds of post.
 * Same size, same colour, same place on the card, so neither side ranks above
 * the other. A person may be looking today and hosting tomorrow.
 */
export function PostKind({ kind, className = "" }: { kind: "offer" | "search"; className?: string }) {
  return (
    <span className={`v3-kind ${className}`}>
      <PixelIcon name={kind === "offer" ? "house" : "person"} size={12} />
      {kind === "offer" ? "Home offer" : "Home search"}
    </span>
  );
}
