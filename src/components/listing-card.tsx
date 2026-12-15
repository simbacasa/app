import { homeTypeCopy } from "@/lib/home-type-copy";
import { listingDetailCopy } from "@/lib/listing-detail-copy";
import Link from "next/link";
import { coverPosition } from "@/lib/property-details";
import type { ResultListing, ResultHost } from "@/lib/search";
import type { NearMiss } from "@/lib/matching";
import { explainShortfall } from "@/lib/matching";
import { fitPercent, fitSegments, FIT_SEGMENTS } from "@/lib/fit-meter";
import { stayLengthLabel } from "@/lib/listing-rules";
import { compactDateRange } from "@/lib/dates";
import { quoteForStay, formatMoney, formatAllRates } from "@/lib/pricing";
import { photoUrl } from "@/lib/photos";
import { Avatar } from "./avatar";
import { PhotoCarousel } from "./photo-carousel";

interface Props {
  listing: ResultListing;
  checkIn: number;
  checkOut: number;
  /** Who shares it. Only passed for approved members; null hides the line. */
  host?: ResultHost | null;
  footer?: React.ReactNode;
  pinned?: boolean;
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
export function ListingCard({ listing, checkIn, checkOut, host, swap = false, bothWays = null, searchUrl, locale = "en", footer, pinned = false }: Props) {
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
          <FitsStamp flexibleNights={listing.flexibleNights} />
          <MatchingDates requested={{ checkIn, checkOut }} matching={{ checkIn, checkOut }} locale={locale} />

          <h3 className="mt-1.5 public-card-title group-hover/listing-link:underline group-focus-visible/listing-link:underline underline-offset-4">
            {listing.title}
          </h3>
          <Area area={listing.area} />

          <HostFree listing={listing} locale={locale} />
          <StayPrice listing={listing} stay={{ checkIn, checkOut }} locale={locale} />

          <Facts locale={locale} listing={listing} swap={swap} />

          {host && !footer && <HostLine host={host} />}
        </Link>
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
          <FitMeter percent={fitPercent(listing.near)} />
          {matching && <MatchingDates requested={requested} matching={matching} locale={locale} />}
          <FitReasons plain reasons={reasons.map((reason) => explainShortfall(reason, listing.currency))} />

          <h3 className="mt-3 public-card-title group-hover/listing-link:underline group-focus-visible/listing-link:underline underline-offset-4">
            {listing.title}
          </h3>
          <Area area={listing.area} />

          <HostFree listing={listing} locale={locale} />

          <StayPrice listing={listing} stay={matching} partial={Boolean(partial)} locale={locale} />

          <Facts locale={locale} listing={listing} swap={swap} />

          {host && !footer && <HostLine host={host} />}
        </Link>
        {footer && <div className="mt-3">{footer}</div>}
      </div>
    </article>
  );
}

/**
 * How well a near miss fits: a row of pixel blocks filling up like a loading
 * bar, with the percent in VT323. Petrol on petrol tint, no box.
 */
export function FitMeter({ percent, compact = false, unknown = false }: { percent: number; compact?: boolean; unknown?: boolean }) {
  const filled = fitSegments(percent);
  const label = unknown ? "Worth checking" : percent === 100 ? "Fits your search" : "Almost a match";
  return (
    <p className={compact ? "flex items-center gap-2 md:gap-2.5" : "flex items-center gap-2.5"}>
      <span className="flex gap-[3px]" aria-hidden>
        {Array.from({ length: FIT_SEGMENTS }, (_, i) => (
          <span key={i}
                className={`fit-seg h-3 w-[7px] ${compact ? "max-md:h-2.5 max-md:w-1.5" : ""} ${i < filled ? "bg-petrol" : "bg-petrol-tint"}`}
                style={{ animationDelay: `${i * 45}ms` }} />
        ))}
      </span>
      <span className={`retro text-[1.125rem] leading-none text-petrol ${compact ? "max-md:text-base" : ""}`}>{label}</span>
    </p>
  );
}

/**
 * What doesn't fit, right under the meter: one short line per reason, each
 * led by a small pixel "≠" in the meter's VT323. No box, no accent border.
 */
export function FitReasons({ reasons, plain = false }: { reasons: string[]; plain?: boolean }) {
  const lines = reasons.flatMap((r) => r.split(/;\s*|\s·\s/)).map((r) => r.trim().replace(/\.$/, "")).filter(Boolean);
  if (lines.length === 0) return null;
  return (
    <ul className="mt-1.5 space-y-0.5" aria-label="What doesn't fit">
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
              title="The host marked these nights as not yet certain: worth asking about">
          {flexibleNights} {flexibleNights === 1 ? "night" : "nights"} not yet certain
        </span>
      )}
    </div>
  );
}

function Area({ area }: { area: string }) {
  return (
    <p className="mt-1 flex items-center gap-1.5 text-sm text-ink-muted">
      <svg viewBox="0 0 12 12" width={12} height={12} aria-hidden className="shrink-0 text-ink-faint">
        <path d="M6 11s3.6-3.4 3.6-6.1a3.6 3.6 0 10-7.2 0C2.4 7.6 6 11 6 11z" fill="none"
              stroke="currentColor" strokeWidth={1.2} />
        <circle cx={6} cy={4.9} r={1.2} fill="currentColor" />
      </svg>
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
  const quote = supported ? quoteForStay(listing, stay) : null;
  const de = locale === "de";
  return (
    <div className="mt-3 flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
      {quote ? (
        <>
          <span className="text-[1.125rem] font-semibold tabular-nums">
            {de ? "Ca." : "Est."} {formatMoney(quote.totalCents, listing.currency)}
          </span>
          <span className="text-sm text-ink-muted">
            {partial
              ? de ? `Für ${nights === 1 ? "die passende Nacht" : `die ${nights} passenden Nächte`}`
                : `For the ${nights === 1 ? "matching night" : `${nights} matching nights`}`
              : de ? `Für deinen Aufenthalt (${nights} ${nights === 1 ? "Nacht" : "Nächte"})`
                : `For your ${nights}-night stay`}
          </span>
          <span className="basis-full text-xs text-ink-faint tabular-nums">
            {formatAllRates(listing, listing.currency)}
          </span>
        </>
      ) : (
        <span className="text-[1.0625rem] font-semibold tabular-nums">
          {formatAllRates(listing, listing.currency)}
        </span>
      )}
    </div>
  );
}

/** One quiet line of the facts that decide whether a place is for you. */
function Facts({ listing, swap = false, locale }: { listing: ResultListing; swap?: boolean; locale: "en" | "de" }) {
  const facts = [
    homeTypeCopy[locale].options[listing.roomType],
    listing.maxGuests !== null && `suitable for up to ${listing.maxGuests}`,
  ];
  if (listing.roomType === "shared" && listing.flatmateCount) facts.push(listingDetailCopy[locale].flatmates(listing.flatmateCount));
  if (listing.flintaOnly) facts.push("FLINTA only");

  return (
    <p className="mt-2.5 text-xs text-ink-muted flex flex-wrap items-center gap-x-2 gap-y-1">
      <span>{facts.join(" · ")}</span>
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
    <p className="mt-auto pt-3 flex items-center gap-2 text-xs text-ink-muted">
      <Avatar name={host.name} image={host.image} size={22} />
      <span className="truncate">Shared by <span className="text-ink font-medium">{host.name?.trim() || "a member"}</span></span>
    </p>
  );
}

function Cover({ listing, href, locale, muted = false }: {
  listing: ResultListing; href: string; locale: "en" | "de"; muted?: boolean;
}) {
  const ratio = "aspect-[4/3]";
  const frame = `w-full shrink-0 self-start sm:w-[43%] ${muted ? "sm:opacity-95" : ""}`;

  if (!listing.coverPhotoKey) {
    return (
      <Link href={href} className={`${frame} ${ratio} grid place-items-center bg-[#EEE9DF]`}>
        <span className="text-xs text-ink-muted">{locale === "de" ? "Noch kein Foto" : "No photo yet"}</span>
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
    <svg viewBox="0 0 12 12" width={12} height={12} aria-hidden className="shrink-0">
      <path d="M2 4h7.5M7.5 2l2 2-2 2M10 8H2.5M4.5 6l-2 2 2 2" fill="none" stroke="currentColor"
            strokeWidth={1.2} strokeLinecap="round" strokeLinejoin="round" />
    </svg>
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
