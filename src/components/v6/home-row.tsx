import { homeTypeCopy } from "@/lib/home-type-copy";
import Link from "next/link";
import type { ShowcaseHome } from "@/lib/showcase";
import { photoUrl } from "@/lib/photos";
import { PhotoCarousel } from "@/components/photo-carousel";
import { polaroidGridCard, previewHeadline, previewLocation, previewPrice, previewTitle } from "./polaroid";
import { formatMoney } from "@/lib/pricing";

/**
 * A real, published home as a noticeboard entry: photo first, then the
 * public basics. No date stamp on members' photos, no host for visitors.
 */
export function HomeRow({ home, polaroid = false, locale = "en", footer }: { home: ShowcaseHome; polaroid?: boolean; locale?: "en" | "de"; footer?: React.ReactNode }) {
  const price = home.fixedStayPrice
    ? [formatMoney(home.fixedStayPrice.cents, home.currency), "total"]
    : home.priceMonthCents
    ? [formatMoney(home.priceMonthCents, home.currency), "month"]
    : [formatMoney(home.pricePerNightCents, home.currency), "night"];
  const href = `/listing/${home.id}${locale === "de" ? "?lang=de" : ""}`;
  return (
    <article className={polaroid ? polaroidGridCard : "group block py-5"}>
      <PhotoCarousel variant="card" urls={(home.photoKeys?.length ? home.photoKeys : [home.coverPhotoKey]).map((key) => photoUrl(key, 800))}
        alignGridToolbar={polaroid} href={href} listingTitle={home.title} locale={locale} aspectClass="aspect-[16/10] md:aspect-[4/3]" />
      <Link href={href} className={`group/listing-link block ${polaroid ? "pb-3" : ""}`}>
        <span className={polaroid ? previewHeadline : "mt-3 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1"}>
          <span className={polaroid ? previewTitle : "public-card-title min-w-0 flex-[1_1_11rem] group-hover/listing-link:underline"}>{home.title}</span>
          <span className={polaroid ? previewPrice : "shrink-0 font-semibold tabular-nums"}>
            {price[0]}<span className="text-sm font-normal text-ink-muted">{home.fixedStayPrice ? " " : " / "}{price[1]}</span>
          </span>
        </span>
        <span className={polaroid ? `mt-1 ${previewLocation}` : "mt-1 block text-sm text-ink-muted"}>
          {home.area} · {homeTypeCopy[locale].options[home.roomType]}
        </span>
        {polaroid && <span className="mt-2 line-clamp-2 h-[2lh] break-words text-sm leading-relaxed text-ink-muted">
          {home.summary || (home.maxGuests ? `Sleeps ${home.maxGuests}` : null)}
        </span>}
      </Link>
      {polaroid ? <div className="listing-preview-footer mt-auto">{footer}</div> : footer && <div className="mt-3">{footer}</div>}
    </article>
  );
}
