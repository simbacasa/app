import { CardDisk } from "@/components/saved-posts";
import { savedPostKey } from "@/lib/saved-post-key";
import { ListingInfoIcon } from "@/components/listing-info-icon";
import { CardDates } from "./card-dates";
import { IllustratedHomeOffer } from "@/components/illustrated-home-offer";
import { formatOpenEnded } from "@/lib/open-ended-availability";
import { HomeSwapIndicator } from "@/components/home-swap-indicator";
import { coverPosition } from "@/lib/property-details";
import { listingDetailCopy } from "@/lib/listing-detail-copy";
import { homeTypeCopy } from "@/lib/home-type-copy";
import Link from "next/link";
import { PageLink } from "./page-navigation-loading";
import type { ResultHost } from "@/lib/search";
import { ListingPhotograph } from "@/components/listing-photograph";
import { ProfileSticker } from "@/components/profile-sticker";
import type { ShowcaseHome } from "@/lib/showcase";
import { rentalDateHint, shortDay } from "@/lib/dates";
import { ShortPeriods } from "@/components/short-periods";
import { photoUrl } from "@/lib/photos";
import { PhotoCarousel } from "@/components/photo-carousel";
import { cardPhotoAspect, cardPhotoFrame, polaroidGridCard } from "./polaroid";
import { advertisedPrice, approximatePrices } from "@/lib/accommodation-cost";
import type { SearchCurrency } from "@/lib/exchange-rates";

type CardHome = Omit<ShowcaseHome, "coverPhotoKey"> & { coverPhotoKey: string | null; searchCurrency?: SearchCurrency | null };

export function HomeRow({ home, locale = "en", footer, href, match, homepageHost, profileHref, discovery = false, previewOnly = false, swap = false, stickerPlacement = "below", budgetEquivalent }: {
  /** The price in the unit someone filters by, such as "about €857 / month" for a weekly price. */
  budgetEquivalent?: string | null;
  home: CardHome;
  swap?: boolean;
  stickerPlacement?: "below" | "beside";
  locale?: "en" | "de";
  footer?: React.ReactNode;
  href?: string;
  match?: React.ReactNode;
  discovery?: boolean;
  profileHref?: string;
  previewOnly?: boolean;
  /** Null is a homepage preview with no visible host identity. */
  homepageHost?: ResultHost | null;
}) {
  const de = locale === "de";
  const price = advertisedPrice(home, home.currency, locale);
  // A total for the home's only dates needn't repeat them, they stand on the line above.
  const fixed = home.fixedStayPrice;
  const priceText = fixed && home.blocks.length === 1 && home.blocks[0].startDay === fixed.startDay && home.blocks[0].endDay === fixed.endDay
    ? price.text?.split(" · ")[0] : price.text;
  const approximate = budgetEquivalent ?? approximatePrices(home, home.searchCurrency, locale)[0];
  const destination = href ?? `/listing/${home.id}${de ? "?lang=de" : ""}`;
  const homepage = homepageHost !== undefined;
  const hostName = homepageHost?.name?.trim();
  const portrait = hostName && <ProfileSticker size="compact" name={hostName} image={homepageHost?.image} preferences={homepageHost?.profileSticker} />;
  const photos = home.photoKeys?.length ? home.photoKeys : home.coverPhotoKey ? [home.coverPhotoKey] : [];
  const cover = photos[0] ? <div className={cardPhotoAspect}>
    <ListingPhotograph src={photoUrl(photos[0], 800)} position={coverPosition(home.coverFraming)} alt="" locale={locale}
      className="block size-full object-cover" loading="lazy" />
  </div> : <IllustratedHomeOffer city={home.city} country={home.country} aspect={cardPhotoAspect} />;
  const next = home.blocks[0];
  const tentative = next && home.tentativeDays.some(day => day >= next.startDay && day < next.endDay);

  const dateNote = tentative ? (de ? "Teils nach Absprache" : "Some dates by agreement") : null;
  const shortNotes = [tentative ? (de ? "teils nach Absprache" : "some on request") : null];
  const flatmates = home.roomType === "shared" ? home.flatmateCount : null;

  const gallery = <PhotoCarousel variant="card" coverPosition={coverPosition(home.coverFraming)} urls={photos.map(key => photoUrl(key, 800))}
    href={destination} listingTitle={home.title} locale={locale} aspectClass={cardPhotoAspect} />;
  const media = photos.length > 0 && !homepage && !previewOnly ? gallery : photos.length > 1 && discovery && !previewOnly ? (
    <div data-postcard-photo data-postcard-media>{gallery}</div>
  ) : (
    <div className={cardPhotoFrame} data-listing-artwork={!previewOnly || undefined}
      data-postcard-photo={discovery || undefined} data-postcard-media={discovery || undefined}>
      {previewOnly ? cover : <PageLink href={destination} prefetch={false} tabIndex={-1}
        aria-label={home.title} data-listing-trigger className="block">{cover}</PageLink>}
      {!homepage && <div aria-hidden className="explore-single-photo-strip" />}
    </div>
  );

  return (
    <article data-discovery-card="offer" data-offer-sticker-placement={stickerPlacement} data-listing-group={!previewOnly || undefined} className={`${polaroidGridCard} relative !pb-2 sm:!pb-2`}>
      {discovery ? <div className="contents" data-postcard-property>
        {media}
        {hostName && <div data-postcard-host>
          {profileHref && !previewOnly ? <Link href={profileHref} prefetch={false} data-artwork-link className="inline-flex max-w-full items-center gap-2 text-petrol">
            <ProfileSticker size="compact" showName={false} name={hostName} image={homepageHost?.image} preferences={homepageHost?.profileSticker} />
            <span data-interaction-label className="font-retro text-sm min-w-0 [overflow-wrap:anywhere]">{hostName}</span>
          </Link> : <span className="inline-flex max-w-full items-center gap-2 text-petrol">
            <ProfileSticker size="compact" showName={false} name={hostName} image={homepageHost?.image} preferences={homepageHost?.profileSticker} />
            <span className="font-retro text-sm min-w-0 [overflow-wrap:anywhere]">{hostName}</span>
          </span>}
        </div>}
      </div> : media}
      <div className={discovery ? "min-w-0 self-center" : "contents"} data-postcard-copy={discovery || undefined} data-offer-composition={discovery ? stickerPlacement : undefined}>
        <div className="min-w-0 pt-2" data-offer-details>
          {previewOnly ? <p className="public-card-title line-clamp-2 text-petrol-deep">{home.title}</p> :
            <PageLink prefetch={false} href={destination} data-listing-trigger data-listing-label className="public-card-title line-clamp-2 text-petrol-deep no-underline underline-offset-2">
              {home.title}
            </PageLink>}
          <div className={`mt-1 flex min-w-0 gap-y-0.5 text-sm text-ink-muted ${homepage ? "flex-wrap items-center gap-x-3" : "flex-col"}`}>
            <span className="inline-flex min-w-0 max-w-full items-center gap-1" data-place title={home.area}>
              <ListingInfoIcon name="location" /><span className="truncate">{home.area}</span>
            </span>
            <span className="inline-flex min-w-0 max-w-full items-center gap-1" data-card-slot="type" data-long={!homepage && flatmates ? true : undefined}>
              <ListingInfoIcon name="home-type" /><span className="min-w-0">{homepage || !flatmates ? homeTypeCopy[locale].options[home.roomType] : listingDetailCopy[locale].roomWith(flatmates)}</span>
            </span>
            {!homepage && <span className="flex min-w-0 items-center gap-1" data-card-slot="capacity">
              {home.maxGuests != null && <><ListingInfoIcon name="capacity" /><span className="sr-only">{listingDetailCopy[locale].sleepsHint} </span>{listingDetailCopy[locale].sleeps(home.maxGuests)}</>}
            </span>}
          </div>
          {homepage ? <>
            {home.openEndedStartDay != null && <p className="mt-1 flex items-start gap-1 text-sm text-petrol" data-card-slot="dates">
              <ListingInfoIcon name="dates" />
              <span>{formatOpenEnded(home.openEndedStartDay, home.minNights, locale, shortDay)}</span>
            </p>}
            {next && <p className="mt-1 flex items-start gap-1 text-sm text-petrol" data-card-slot="dates">
              <ListingInfoIcon name="dates" />
              <span title={rentalDateHint[locale]}><span className="sr-only">{rentalDateHint[locale]} </span><ShortPeriods periods={home.blocks} locale={locale} />
                {dateNote && <span className={discovery ? "block text-xs text-ink-muted" : undefined}>{discovery ? "" : " · "}{dateNote}</span>}
              </span>
            </p>}
          </> : <>
            {home.openEndedStartDay != null && <CardDates notes={[home.minNights ? listingDetailCopy[locale].nightsOrMore(home.minNights) : null, ...(next ? [] : shortNotes)]}>
              {formatOpenEnded(home.openEndedStartDay, null, locale, shortDay)}
            </CardDates>}
            {next && <CardDates hint={rentalDateHint[locale]} notes={shortNotes}><ShortPeriods fitted periods={home.blocks} locale={locale} /></CardDates>}
          </>}
          {homepage ? swap && <div className="mt-1"><HomeSwapIndicator locale={locale} /></div>
            : <div data-card-slot="swap">{swap && <HomeSwapIndicator locale={locale} />}</div>}
          {price.text && <p className="mt-1 flex items-start gap-1 text-sm font-semibold tabular-nums monetary-amount text-ink" data-card-slot="price">
            <ListingInfoIcon name="money" />
            <span className="min-w-0">{priceText}{approximate && <span className="font-normal text-ink-muted"> ({approximate})</span>}</span>
          </p>}
          {/* Explore leaves cost notes to the post itself. */}
          {homepage && price.text && price.qualification && <p className="pl-7 text-xs text-ink-muted">{price.qualification}</p>}
        </div>
        {homepage && !discovery && hostName && <div
          className="mt-2 flex items-center gap-2 text-sm text-petrol">
          {profileHref && !previewOnly ? <Link href={profileHref} aria-label={hostName} data-artwork-link
            className="block w-24 max-w-full">{portrait}</Link>
            : portrait}
        </div>}
      </div>
      {discovery && footer && <div className="relative z-10 empty:hidden" data-postcard-tools>{footer}</div>}
      {!homepage && <div className="relative z-10 mt-1 empty:mt-0" data-card-slot="match">{match}</div>}
      {!homepage && footer && <div data-offer-footer className="mt-3 pb-2 pt-2">{footer}</div>}
      <CardDisk post={savedPostKey("offer", home.id)} />
    </article>
  );
}
