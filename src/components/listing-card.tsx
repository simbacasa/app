import Link from "next/link";
import type { ResultListing, ResultHost } from "@/lib/search";
import type { NearMiss } from "@/lib/matching";
import { explainShortfall } from "@/lib/matching";
import { fitPercent, fitSegments, FIT_SEGMENTS } from "@/lib/fit-meter";
import { stayLengthLabel } from "@/lib/listing-rules";
import { formatRange } from "@/lib/dates";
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
export function ListingCard({ listing, checkIn, checkOut, host, swap = false, bothWays = null, searchUrl, locale = "en", footer }: Props) {
  const nights = checkOut - checkIn;
  const query = new URLSearchParams();
  if (searchUrl) query.set("fromSearch", searchUrl);
  if (locale === "de") query.set("lang", locale);
  const href = `/listing/${listing.id}${query.size ? `?${query}` : ""}`;

  return (
    <article className="group block py-5 sm:flex sm:gap-6">
      <Cover listing={listing} href={href} locale={locale} />
      <div className="min-w-0 flex-1 pt-3 sm:pt-0">
        <Link href={href} className="block">
          {bothWays && <BothWaysReason reason={bothWays} />}
          <FitsStamp flexibleNights={listing.flexibleNights} />

          <h3 className="mt-1.5 public-card-title group-hover:underline underline-offset-4">
            {listing.title}
          </h3>
          <Area area={listing.area} />

          <p className="mt-2.5 text-sm text-petrol font-medium">
            Free {formatRange(checkIn, checkOut)}
            <span className="text-ink-muted font-normal"> · your {nights} {nights === 1 ? "night" : "nights"}</span>
          </p>

          <StayPrice listing={listing} stay={{ checkIn, checkOut }} />

          <Facts listing={listing} swap={swap} />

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
export function NearMissCard({ listing, checkIn, checkOut, host, swap = false, bothWays = null, searchUrl, locale = "en", footer }:
  Props & { listing: ResultListing & { near: NearMiss } }) {
  const nights = checkOut - checkIn;
  const query = new URLSearchParams();
  if (searchUrl) query.set("fromSearch", searchUrl);
  if (locale === "de") query.set("lang", locale);
  const href = `/listing/${listing.id}${query.size ? `?${query}` : ""}`;

  return (
    <article className="group block py-5 sm:flex sm:gap-6">
      <Cover listing={listing} href={href} locale={locale} muted />
      <div className="min-w-0 flex-1 pt-3 sm:pt-0">
        <Link href={href} className="block">
          {bothWays && <BothWaysReason reason={bothWays} />}
          {/* The reason leads: how much fits, as a small retro meter, then
              exactly what doesn't, said plainly. */}
          <FitMeter percent={fitPercent(listing.near)} />
          <FitReasons reasons={listing.near.shortfalls.map((s) => explainShortfall(s, listing.currency))} />

          <h3 className="mt-3 public-card-title group-hover:underline underline-offset-4">
            {listing.title}
          </h3>
          <Area area={listing.area} />

          <HostFree listing={listing} />

          <StayPrice listing={listing} stay={{ checkIn, checkOut }} conditional />

          <Facts listing={listing} swap={swap} />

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
export function FitMeter({ percent, compact = false }: { percent: number; compact?: boolean }) {
  const filled = fitSegments(percent);
  return (
    <p className={compact ? "flex items-center gap-2 md:gap-2.5" : "flex items-center gap-2.5"} role="meter" aria-valuemin={0} aria-valuemax={100}
       aria-valuenow={percent} aria-label={percent === 100 ? "Fits your search" : `Fits ${percent}%`}>
      <span className="flex gap-[3px]" aria-hidden>
        {Array.from({ length: FIT_SEGMENTS }, (_, i) => (
          <span key={i}
                className={`fit-seg h-3 w-[7px] ${compact ? "max-md:h-2.5 max-md:w-1.5" : ""} ${i < filled ? "bg-petrol" : "bg-petrol-tint"}`}
                style={{ animationDelay: `${i * 45}ms` }} />
        ))}
      </span>
      <span className={`retro text-[1.125rem] leading-none text-petrol ${compact ? "max-md:text-base" : ""}`} aria-hidden>{percent}% fit</span>
    </p>
  );
}

/**
 * What doesn't fit, right under the meter: one short line per reason, each
 * led by a small pixel "≠" in the meter's VT323. No box, no accent border.
 */
export function FitReasons({ reasons }: { reasons: string[] }) {
  const lines = reasons.flatMap((r) => r.split(/;\s*|\s·\s/)).map((r) => r.trim().replace(/\.$/, "")).filter(Boolean);
  if (lines.length === 0) return null;
  return (
    <ul className="mt-1.5 space-y-0.5" aria-label="What doesn't fit">
      {lines.map((line) => (
        <li key={line} className="flex items-baseline gap-2 text-sm leading-snug text-ink-muted">
          <span aria-hidden className="retro w-3 shrink-0 text-center text-[1.0625rem] leading-none text-petrol">≠</span>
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
function StayPrice({ listing, stay, conditional = false }:
  { listing: ResultListing; stay: { checkIn: number; checkOut: number }; conditional?: boolean }) {
  const nights = stay.checkOut - stay.checkIn;
  const quote = quoteForStay(listing, stay);
  return (
    <div className="mt-3 flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
      {quote ? (
        <>
          <span className="text-[1.125rem] font-semibold tabular-nums">
            about {formatMoney(quote.totalCents, listing.currency)}
          </span>
          <span className="text-sm text-ink-muted">
            {conditional ? "if it worked for" : "for"} {nights} {nights === 1 ? "night" : "nights"}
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
function Facts({ listing, swap = false }: { listing: ResultListing; swap?: boolean }) {
  const facts = [
    listing.roomType === "whole_flat"
      ? "Whole flat"
      : listing.flatmateCount ? `Shared with ${listing.flatmateCount}` : "Shared flat",
    `sleeps ${listing.maxGuests}`,
  ];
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
function HostFree({ listing }: { listing: ResultListing }) {
  if (listing.blocks.length === 0) return null;
  const shown = listing.blocks.slice(0, 2);
  const rest = listing.blocks.length - shown.length;
  const stay =
    listing.minNights || listing.maxNights
      ? ` · stays of ${stayLengthLabel(listing.minNights, listing.maxNights).toLowerCase()}`
      : "";
  return (
    <p className="mt-2.5 text-sm text-ink-soft">
      Host free {shown.map((b) => formatRange(b.startDay, b.endDay)).join(", ")}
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
  const ratio = "aspect-[16/10] sm:aspect-[4/3]";
  const frame = `w-full shrink-0 self-start sm:w-56 md:w-64 ${muted ? "sm:opacity-90" : ""}`;

  if (!listing.coverPhotoKey) {
    return (
      <Link href={href} className={`${frame} ${ratio} grid place-items-center bg-[#EEE9DF]`}>
        <span className="text-xs text-ink-muted">{locale === "de" ? "Noch kein Foto" : "No photo yet"}</span>
      </Link>
    );
  }

  return (
    <PhotoCarousel variant="card" className={frame} aspectClass={ratio} href={href} listingTitle={listing.title}
      locale={locale} urls={(listing.photoKeys ?? [listing.coverPhotoKey]).map((key) => photoUrl(key, 800))} />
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
