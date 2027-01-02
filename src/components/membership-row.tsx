import { PixelIcon } from "@/components/brand/v2/analog";

/** One line of the member's own membership page. The list around the rows closes with its own bottom line. */
export const membershipRowClass = "flex min-h-13 w-full cursor-pointer items-center justify-between gap-3 border-t border-line-strong py-2 text-left font-medium text-petrol underline-offset-4 hover:underline";
export const membershipSummaryClass = `${membershipRowClass} list-none [&::-webkit-details-marker]:hidden`;

/** Points down where a row opens in place (inside a `group`), and to the right where it leads on. */
export function RowChevron({ opens = false }: { opens?: boolean }) {
  return <PixelIcon name="chevron" size={20} className={`shrink-0 ${opens ? "group-open:rotate-180" : "-rotate-90"}`} />;
}
