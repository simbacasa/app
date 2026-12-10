import Link from "next/link";
import type { ShowcaseHome } from "@/lib/showcase";
import { photoUrl } from "@/lib/photos";
import { PhotoCarousel } from "@/components/photo-carousel";
import { polaroidFrame } from "./polaroid";
import { formatMoney } from "@/lib/pricing";

/**
 * A real, published home as a noticeboard entry: photo first, then the
 * public basics. No date stamp on members' photos, no host for visitors.
 */
export function HomeRow({ home, polaroid = false, locale = "en", footer }: { home: ShowcaseHome; polaroid?: boolean; locale?: "en" | "de"; footer?: React.ReactNode }) {
  const price = home.priceMonthCents
    ? [formatMoney(home.priceMonthCents, home.currency), "month"]
    : [formatMoney(home.pricePerNightCents, home.currency), "night"];
  const href = `/listing/${home.id}${locale === "de" ? "?lang=de" : ""}`;
  return (
    <article className={polaroid ? polaroidFrame : "group block py-5"}>
      <PhotoCarousel variant="card" urls={(home.photoKeys ?? [home.coverPhotoKey]).map((key) => photoUrl(key, 800))}
        href={href} listingTitle={home.title} locale={locale} aspectClass={polaroid ? "aspect-square" : "aspect-[16/10]"} />
      <Link href={href} className="block">
        <span className="mt-3 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
          <span className="public-card-title min-w-0 flex-[1_1_11rem] group-hover:underline underline-offset-4">{home.title}</span>
          <span className="shrink-0 font-semibold tabular-nums">{price[0]}<span className="text-sm font-normal text-ink-muted"> / {price[1]}</span></span>
        </span>
        <span className="mt-1 block text-sm text-ink-muted">
          {home.area} · {home.roomType === "shared" ? "Room in a shared flat" : "Whole flat"}
        </span>
        {polaroid && home.summary?.trim() && (
          <span className="mt-2 block break-words text-sm leading-relaxed text-ink-muted">{home.summary}</span>
        )}
      </Link>
      {footer && <div className="mt-3">{footer}</div>}
    </article>
  );
}
