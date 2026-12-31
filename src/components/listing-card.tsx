import { ListingInfoIcon } from "@/components/listing-info-icon";
import { IllustratedHomeOffer } from "@/components/illustrated-home-offer";
import { accommodationQuote, approximateAmount, approximatePrices, formatAdvertisedPrice } from "@/lib/accommodation-cost";
import { PixelIcon } from "@/components/brand/v2/analog";
import { homeTypeCopy } from "@/lib/home-type-copy";
import { listingDetailCopy } from "@/lib/listing-detail-copy";
import Link from "next/link";
import { coverPosition } from "@/lib/property-details";
import type { ResultListing, ResultHost } from "@/lib/search";
import type { NearMiss } from "@/lib/matching";
import { explainShortfall } from "@/lib/matching";
import { matchLevel, matchStatus, type MatchAgainst } from "@/lib/match-level";
import { fitPercent, fitSegments, FIT_SEGMENTS } from "@/lib/fit-meter";
import { stayLengthLabel } from "@/lib/listing-rules";
import { compactDateRange } from "@/lib/dates";
import { formatMoney } from "@/lib/pricing";
import { photoUrl } from "@/lib/photos";
import { ProfileSticker } from "./profile-sticker";
import { PhotoCarousel } from "./photo-carousel";
import { cardPhotoAspect, cardPhotoFrame } from "./v6/polaroid";

interface Props {
  listing: ResultListing;
  checkIn: number;
  checkOut: number;
  /** Who shares it. Only passed for approved members; null hides the line. */
  host?: ResultHost | null;
  footer?: React.ReactNode;
  pinned?: boolean;
  fitUnknown?: boolean;
  /** LOCAL DRAFT: the host is open to swapping this place. */
  swap?: boolean;
  searchUrl?: string;
  locale?: "en" | "de";
  /** LOCAL DRAFT: why it fits both ways, for the top section. */
  bothWays?: string | null;
}

/**
 * A result, read top to bottom in the order people decide: what it is, where,
 * whether it's free, what it costs. Secondary facts sit in one quiet line;
 * the full set (deposit, Anmeldung, pets…) is on the listing page.
 *
 * Phone: photo on top. From `sm`: a large print beside the text.
 */
export function ListingCard({ listing, checkIn, checkOut, host, swap = false, bothWays = null, searchUrl, locale = "en", footer, pinned = false, fitUnknown = false }: Props) {
  const query = new URLSearchParams();
  if (searchUrl) query.set("fromSearch", searchUrl);
  if (locale === "de") query.set("lang", locale);
  const href = `/listing/${listing.id}${query.size ? `?${query}` : ""}`;

  return (
    <article className={`group block py-5 sm:flex sm:items-start sm:gap-5 ${pinned ? "pinned-listing my-3 border border-line bg-paper px-3" : ""}`}>
      <Cover listing={listing} href={href} locale={locale} />
      <div className="min-w-0 flex-1 pt-3 sm:pt-0">
        <Link href={href} className="group/listing-link block">
          {bothWays && <BothWaysReason reason={bothWays} />}
          {!fitUnknown && <FitsStamp flexibleNights={listing.flexibleNights} />}
          <MatchingDates requested={{ checkIn, checkOut }} matching={{ checkIn, checkOut }} locale={locale} />

          <h3 className="mt-1.5 public-card-title group-hover/listing-link:underline group-focus-visible/listing-link:underline underline-offset-4">
            {listing.title}
          </h3>
          <Area area={listing.area} />

          <HostFree listing={listing} locale={locale} />
          <StayPrice listing={listing} stay={{ checkIn, checkOut }} locale={locale} />

          <Facts locale={locale} listing={listing} swap={swap} />

        </Link>
        {host && !footer && <HostLine host={host} />}
        {footer && <div className="mt-3">{footer}</div>}
      </div>
    </article>
  );
}

/**
 * A listing that doesn't fit as posted, with exactly what doesn't fit. It
 * never says "available": the host would have to agree to something first.
 */
export function NearMissCard({ listing, checkIn, checkOut, host, swap = false, bothWays = null, searchUrl, locale = "en", footer, pinned = false }:
  Props & { listing: ResultListing & { near: NearMiss } }) {
  const requested = { checkIn, checkOut };
  const partial = listing.near.shortfalls.find((reason) => reason.kind === "partialAvailability");
  const noOverlap = listing.near.shortfalls.some((reason) => reason.kind === "startsLate" || reason.kind === "endsEarly");
  const matching = partial ? { checkIn: partial.overlapStart, checkOut: partial.overlapEnd }
    : noOverlap ? null : requested;
  const reasons = listing.near.shortfalls.filter((reason) => reason.kind !== "partialAvailability");
  const query = new URLSearchParams();
  if (searchUrl) query.set("fromSearch", searchUrl);
  if (locale === "de") query.set("lang", locale);
  const href = `/listing/${listing.id}${query.size ? `?${query}` : ""}`;

  return (
    <article className={`group block py-5 sm:flex sm:items-start sm:gap-5 ${pinned ? "pinned-listing my-3 border border-line bg-paper px-3" : ""}`}>
      <Cover listing={listing} href={href} locale={locale} muted />
      <div className="min-w-0 flex-1 pt-3 sm:pt-0">
        <Link href={href} className="group/listing-link block">
          {bothWays && <BothWaysReason reason={bothWays} />}
          {/* The reason leads: how much fits, as a small retro meter, then
              exactly what doesn't, said plainly. */}
          <FitMeter percent={fitPercent(listing.near)} locale={locale} />
          {matching && <MatchingDates requested={requested} matching={matching} locale={locale} />}
          <FitReasons plain locale={locale} reasons={reasons.map((reason) => explainShortfall(reason, listing.currency, locale))} />

          <h3 className="mt-3 public-card-title group-hover/listing-link:underline group-focus-visible/listing-link:underline underline-offset-4">
            {listing.title}
          </h3>
          <Area area={listing.area} />

          <HostFree listing={listing} locale={locale} />

          <StayPrice listing={listing} stay={matching} partial={Boolean(partial)} locale={locale} />

          <Facts locale={locale} listing={listing} swap={swap} />

        </Link>
        {host && !footer && <HostLine host={host} />}
        {footer && <div className="mt-3">{footer}</div>}
      </div>
    </article>
  );
}

/**
 * How well a near miss fits: a row of pixel blocks filling up like a loading
 * bar, with outlined empty segments and a status label in VT323.
 */
export function FitMeter({ percent, compact = false, unknown = false, against = "search", locale = "en" }: { percent: number; compact?: boolean; unknown?: boolean; against?: MatchAgainst; locale?: "en" | "de" }) {
  const filled = fitSegments(percent);
  const statusLabel = matchStatus(matchLevel(percent, unknown), against, locale);
  return (
    <p className={compact ? "flex items-center gap-2 md:gap-2.5" : "flex items-center gap-2.5"}>
      <span className="flex gap-[3px]" aria-hidden>
        {Array.from({ length: FIT_SEGMENTS }, (_, i) => (
          <span key={i}
                className={`fit-seg h-3 w-[7px] ${compact ? "max-md:h-2.5 max-md:w-1.5" : ""} ${i < filled ? "bg-petrol" : "border border-petrol"}`}
                style={{ animationDelay: `${i * 45}ms` }} />
        ))}
      </span>
      <span className={`retro text-[1.125rem] leading-none text-petrol ${compact ? "max-md:text-base" : ""}`}>{statusLabel}</span>
    </p>
  );
}

/**
 * What doesn't fit, right under the meter: one short line per reason, each
 * led by a small pixel "≠" in the meter's VT323. No box, no accent border.
 */
export function FitReasons({ reasons, plain = false, locale = "en" }: { reasons: string[]; plain?: boolean; locale?: "en" | "de" }) {
  const lines = reasons.flatMap((r) => r.split(/;\s*|\s·\s/)).map((r) => r.trim().replace(/\.$/, "")).filter(Boolean);
  if (lines.length === 0) return null;
  return (
    <ul className="mt-1.5 space-y-0.5" aria-label={plain ? (locale === "de" ? "Details zum Vergleich" : "How it compares") : locale === "de" ? "Was nicht passt" : "What doesn’t fit"}>
      {lines.map((line) => (
        <li key={line} className="flex items-baseline gap-2 text-sm leading-snug text-ink-muted">
          {!plain && <span aria-hidden className="retro w-3 shrink-0 text-center text-[1.0625rem] leading-none text-petrol">≠</span>}
          <span>{line}</span>
        </li>
      ))}
    </ul>
  );
}

/** An exact match: the same meter, full. Uncertain nights are named beside it. */
function FitsStamp({ flexibleNights }: { flexibleNights: number }) {
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
      <FitMeter percent={100} />
      {flexibleNights > 0 && (
        <span className="text-[0.8125rem] text-ink-muted"
              title="These dates are tentative. Get in touch to check availability.">
          {flexibleNights} {flexibleNights === 1 ? "night" : "nights"} not yet certain
        </span>
      )}
    </div>
  );
}

function Area({ area }: { area: string }) {
  return (
    <p className="mt-1 flex items-center gap-1.5 text-sm text-ink-muted">
      <ListingInfoIcon name="location" />
      <span className="truncate">{area}</span>
    </p>
  );
}

/**
 * The total for the searched stay, so results compare like for like. Uses
 * the same whole-period rule as the host's rates (pricing.ts), and says
 * "about" because the host and guest agree the final sum themselves.
 */
type Stay = { checkIn: number; checkOut: number };

function MatchingDates({ requested, matching, locale }: { requested: Stay; matching: Stay; locale: "en" | "de" }) {
  const total = requested.checkOut - requested.checkIn;
  const nights = matching.checkOut - matching.checkIn;
  const de = locale === "de";
  const label = nights === total
    ? de ? total === 1 ? "Deine gewünschte Nacht passt" : `Alle ${total} gewünschten Nächte passen`
      : total === 1 ? "Your requested night matches" : `All ${total} of your nights match`
    : de ? `${nights} von ${total} gewünschten Nächten passen` : `${nights} of your ${total} nights match`;
  return (
    <div className="mt-1">
      <p className="text-sm font-semibold text-ink">{label}</p>
      <p className="text-xs text-ink-muted">{compactDateRange(matching.checkIn, matching.checkOut, locale)}</p>
    </div>
  );
}

function StayPrice({ listing, stay, partial = false, locale }:
  { listing: ResultListing; stay: Stay | null; partial?: boolean; locale: "en" | "de" }) {
  const nights = stay ? stay.checkOut - stay.checkIn : 0;
  const supported = stay && nights >= (listing.minNights ?? 1) && nights <= (listing.maxNights ?? Infinity);
  const quote = supported ? accommodationQuote(listing, stay) : null;
  const de = locale === "de";
  const approximate = approximatePrices(listing, listing.searchCurrency, locale, true).join(" · ");
  return (
    <div className="mt-3 flex items-start gap-1">
      <ListingInfoIcon name="money" className="mt-0.5" />
      <div className="flex min-w-0 flex-wrap items-baseline gap-x-2 gap-y-0.5">
      {quote ? (
        <>
          <span className="text-[1.125rem] font-semibold tabular-nums monetary-amount">
            {quote.complete ? de ? "Ca." : "Est." : de ? "Nur Miete" : "Rent only"} {formatMoney(quote.totalCents, listing.currency, true, locale)}
            {listing.searchCurrency && <span className="text-sm font-normal text-ink-muted"> ({approximateAmount(quote.totalCents, listing.searchCurrency, locale)})</span>}
          </span>
          <span className="text-sm text-ink-muted">
            {partial
              ? de ? `Für ${nights === 1 ? "die passende Nacht" : `die ${nights} passenden Nächte`}`
                : `For the ${nights === 1 ? "matching night" : `${nights} matching nights`}`
              : de ? `Für deinen Aufenthalt (${nights} ${nights === 1 ? "Nacht" : "Nächte"})`
                : `For your ${nights}-night stay`}
          </span>
          <span className="basis-full text-xs text-ink-faint tabular-nums monetary-amount">
            {formatAdvertisedPrice(listing, listing.currency, locale, true)}
          </span>
        </>
      ) : (
        <span className="text-[1.0625rem] font-semibold tabular-nums monetary-amount">
          {formatAdvertisedPrice(listing, listing.currency, locale, true)}
          {approximate && <span className="text-sm font-normal text-ink-muted"> ({approximate})</span>}
        </span>
      )}
      </div>
    </div>
  );
}

/** One quiet line of the facts that decide whether a place is for you. */
function Facts({ listing, swap = false, locale }: { listing: ResultListing; swap?: boolean; locale: "en" | "de" }) {
  return (
    <p className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-ink-muted">
      <span className="inline-flex min-w-0 items-center gap-1">
        <ListingInfoIcon name="home-type" />{homeTypeCopy[locale].options[listing.roomType]}
      </span>
      {listing.maxGuests !== null && <span className="inline-flex min-w-0 items-center gap-1">
        <ListingInfoIcon name="capacity" /><span className="sr-only">{listingDetailCopy[locale].sleepsHint} </span>{listingDetailCopy[locale].sleeps(listing.maxGuests)}
      </span>}
      {listing.roomType === "shared" && listing.flatmateCount ? <span className="inline-flex min-w-0 items-center gap-1">
        <ListingInfoIcon name="people" />{listingDetailCopy[locale].flatmates(listing.flatmateCount)}
      </span> : null}
      {listing.flintaOnly && <span>FLINTA*</span>}
      {swap && (
        <span className="inline-flex items-center gap-1 text-petrol font-medium"
              title="The host is open to swapping this place">
          <SwapIcon />Swap possible
        </span>
      )}
    </p>
  );
}

/** For a near miss: when the host is actually free, so the gap is concrete. */
function HostFree({ listing, locale }: { listing: ResultListing; locale: "en" | "de" }) {
  if (listing.blocks.length === 0) return null;
  const shown = listing.blocks.slice(0, 2);
  const rest = listing.blocks.length - shown.length;
  const stay =
    listing.minNights || listing.maxNights
      ? ` · stays of ${stayLengthLabel(listing.minNights, listing.maxNights).toLowerCase()}`
      : "";
  return (
    <p className="mt-2.5 text-sm text-ink-soft">
      {locale === "de" ? "Verfügbar" : "Available"} {shown.map((b) => compactDateRange(b.startDay, b.endDay, locale)).join(" · ")}
      {rest > 0 && ` +${rest} more`}
      <span className="text-ink-muted">{stay}</span>
    </p>
  );
}

/** Who's sharing it. Members only; the caller leaves it out otherwise. */
function HostLine({ host }: { host: ResultHost }) {
  return (
    <Link href={`/members/${encodeURIComponent(host.id)}`} className="mt-auto pt-3 flex items-center gap-2 text-xs text-ink-muted">
      <ProfileSticker size="compact" name={host.name || "A member"} image={host.image} preferences={host.profileSticker} />
    </Link>
  );
}

function Cover({ listing, href, locale, muted = false }: {
  listing: ResultListing; href: string; locale: "en" | "de"; muted?: boolean;
}) {
  const ratio = cardPhotoAspect;
  const frame = `w-full shrink-0 self-start sm:w-[43%] ${muted ? "sm:opacity-95" : ""}`;

  if (!listing.coverPhotoKey) {
    return (
      <Link href={href} className={`${frame} ${cardPhotoFrame}`}>
        <IllustratedHomeOffer city={listing.city} country={listing.country} aspect={ratio} />
      </Link>
    );
  }

  return (
    <PhotoCarousel variant="card" className={frame} aspectClass={ratio} href={href} listingTitle={listing.title}
      locale={locale} coverPosition={coverPosition(listing.coverFraming)} urls={(listing.photoKeys ?? [listing.coverPhotoKey]).map((key) => photoUrl(key, 800))} />
  );
}

/** Two arrows passing each other: a swap. */
function SwapIcon() {
  return (
    <PixelIcon name="swap" size={12} className="shrink-0" />
  );
}

/** LOCAL DRAFT: the one-line reason a result fits both ways. */
function BothWaysReason({ reason }: { reason: string }) {
  return (
    <div className="mb-3">
      <p className="flex items-center gap-1.5 text-[0.8125rem] font-medium text-petrol">
        <SwapIcon />Fits both ways
      </p>
      <p className="mt-1 text-sm leading-relaxed text-ink">{reason}</p>
    </div>
  );
}

/** "Host wants 28+ nights, you want 19" → "Host wants 28+ nights, you want 19." */
