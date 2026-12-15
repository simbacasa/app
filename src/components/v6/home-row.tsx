import { coverPosition } from "@/lib/property-details";
import { homeTypeCopy } from "@/lib/home-type-copy";
import Link from "next/link";
import type { ResultHost } from "@/lib/search";
import { ListingPhotograph } from "@/components/listing-photograph";
import { Avatar } from "@/components/avatar";
import type { ShowcaseHome } from "@/lib/showcase";
import { compactDateRange } from "@/lib/dates";
import { photoUrl } from "@/lib/photos";
import { PhotoCarousel } from "@/components/photo-carousel";
import { cardPhotoAspect, cardPhotoFrame, polaroidGridCard } from "./polaroid";
import { formatMoney, quotedRates } from "@/lib/pricing";
import { VerifiedMark } from "@/components/brand/trust";
import { Icon } from "@/components/v3/kit";

type CardHome = Omit<ShowcaseHome, "coverPhotoKey"> & { coverPhotoKey: string | null };

export function HomeRow({ home, locale = "en", footer, href, match, homepageHost, polaroid, discovery = false, verified = false }: {
  home: CardHome;
  locale?: "en" | "de";
  footer?: React.ReactNode;
  href?: string;
  match?: React.ReactNode;
  verified?: boolean;
  discovery?: boolean;
  polaroid?: boolean;
  /** Null is a homepage preview with no visible host identity. */
  homepageHost?: ResultHost | null;
}) {
  const de = locale === "de";
  const rate = quotedRates(home).at(-1);
  const price = home.fixedStayPrice
    ? `${formatMoney(home.fixedStayPrice.cents, home.currency)} ${de ? "gesamt" : "total"}`
    : rate ? `${formatMoney(rate[1], home.currency)} / ${de ? { night: "Nacht", week: "Woche", month: "Monat" }[rate[0]] : rate[0]}` : null;
  const destination = href ?? `/listing/${home.id}${de ? "?lang=de" : ""}`;
  const homepage = homepageHost !== undefined;
  const hostName = homepageHost?.name?.trim().split(/\s+/)[0];
  const photos = home.photoKeys?.length ? home.photoKeys : home.coverPhotoKey ? [home.coverPhotoKey] : [];
  const [next, ...later] = home.blocks;
  const tentative = next && home.tentativeDays?.some(day => day >= next.startDay && day < next.endDay);

  return (
    <article data-discovery-card="offer" className={`${polaroid === false ? "group block py-5" : polaroidGridCard} relative !pb-2 sm:!pb-2`}>
      {photos.length > 0 ? (homepage ? (
        <div className={cardPhotoFrame}>
          <div className={cardPhotoAspect}>
            <ListingPhotograph src={photoUrl(photos[0], 800)} position={coverPosition(home.coverFraming)} alt="" locale={locale}
              className="block size-full object-cover" loading="lazy" />
          </div>
        </div>
      ) : <PhotoCarousel variant="card" coverPosition={coverPosition(home.coverFraming)} urls={photos.map(key => photoUrl(key, 800))}
        className="relative z-10" alignGridToolbar href={destination} listingTitle={home.title} locale={locale} aspectClass={cardPhotoAspect} />) : discovery && <div className={cardPhotoFrame}>
          <div className={`${cardPhotoAspect} grid place-items-center bg-background text-sm text-ink-muted`}>
            {de ? "Noch kein Foto" : "No photo yet"}
          </div>
        </div>}
      <div className={discovery ? "min-w-0 self-center" : "contents"} data-postcard-copy={discovery || undefined}>
        <div className="min-w-0 pt-2">
          <Link href={destination} className="public-card-title line-clamp-2 text-petrol-deep underline-offset-2 after:absolute after:inset-0 hover:underline focus-visible:underline">
            {home.title}
          </Link>
          <p className="mt-1 truncate text-sm text-ink-muted" title={home.area}>{home.area} · {homeTypeCopy[locale].options[home.roomType]}</p>
          {next && <p className="mt-1 flex items-start gap-1 text-sm text-petrol">
            <Icon name="calendar" className="mt-0.5 size-4 shrink-0" />
            <span>{compactDateRange(next.startDay, next.endDay, locale)}
              {later.length > 0 && <> · +{later.length} {de ? "weitere" : "more"}</>}
              {tentative && <> · {de ? "Teils nach Absprache" : "Some dates by agreement"}</>}
            </span>
          </p>}
          {price && <p className="mt-1 text-sm font-semibold tabular-nums text-ink">{price}</p>}
        </div>
        {(hostName || verified || discovery) && <div data-postcard-meta={discovery || undefined}
          className={discovery ? "mt-2 flex flex-wrap items-center gap-x-3 gap-y-1" : "mt-auto"}>
          {homepage && hostName && <div className={`flex items-center gap-2 text-sm text-petrol ${discovery ? "" : "pt-2"}`}>
            <Avatar name={hostName} image={homepageHost?.image ?? null} size={24} />
            <span>{hostName}</span>
          </div>}
          {verified && <VerifiedMark className={discovery ? "" : "mt-2"} label={de ? "Verifiziert" : "Verified member"} />}
          {discovery && <Link href={destination} className="relative z-10 inline-flex min-h-11 items-center self-start v6-link font-retro">
            {de ? "Zuhause ansehen ›" : "View home ›"}
          </Link>}
        </div>}
      </div>
      {!homepage && match && <div className="relative z-10 mt-1">{match}</div>}
      {!homepage && footer && <div className="mt-auto pt-1">{footer}</div>}
    </article>
  );
}
