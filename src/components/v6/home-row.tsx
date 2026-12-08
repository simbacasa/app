import Link from "next/link";
import type { ShowcaseHome } from "@/lib/showcase";
import { photoUrl } from "@/lib/photos";
import { formatMoney } from "@/lib/pricing";

/**
 * A real, published home as a noticeboard entry: photo first, then the
 * public basics. No date stamp on members' photos, no host for visitors.
 */
export function HomeRow({ home }: { home: ShowcaseHome }) {
  const price = home.priceMonthCents
    ? [formatMoney(home.priceMonthCents, home.currency), "month"]
    : [formatMoney(home.pricePerNightCents, home.currency), "night"];
  return (
    <Link href={`/listing/${home.id}`} className="group block py-5">
      <span className="block aspect-[16/10] overflow-hidden bg-[#EEE9DF]">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={photoUrl(home.coverPhotoKey, 800)} alt="" loading="lazy"
             className="size-full object-cover transition-transform duration-500 group-hover:scale-[1.015]" />
      </span>
      <span className="mt-3 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <span className="public-card-title min-w-0 flex-[1_1_11rem] group-hover:underline underline-offset-4">{home.title}</span>
        <span className="shrink-0 font-semibold tabular-nums">{price[0]}<span className="text-sm font-normal text-ink-muted"> / {price[1]}</span></span>
      </span>
      <span className="mt-1 block text-sm text-ink-muted">
        {home.area} · {home.roomType === "shared" ? "Room in a shared flat" : "Whole flat"}
      </span>
    </Link>
  );
}
