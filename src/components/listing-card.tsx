import Link from "next/link";
import type { ResultListing, ResultHost } from "@/lib/search";
import type { NearMiss } from "@/lib/matching";
import { explainShortfall } from "@/lib/matching";
import { formatRange } from "@/lib/dates";
import { quoteForStay, formatMoney, formatAllRates } from "@/lib/pricing";
import { photoUrl } from "@/lib/photos";
import { DateStamp } from "./brand/snapshot";
import { PixelLion } from "./brand/pixel-lion";
import { VerifiedMark } from "./brand/trust";
import { Avatar } from "./avatar";

interface Props {
  listing: ResultListing;
  checkIn: number;
  checkOut: number;
  /** Who shares it. Only passed for approved members; null hides the line. */
  host?: ResultHost | null;
}

/**
 * A result, read top to bottom in the order people decide: what it is, where,
 * whether it's free, what it costs. Secondary facts sit in one quiet line;
 * the full set (deposit, Anmeldung, pets…) is on the listing page.
 *
 * Phone: photo on top. From `sm`: a large print beside the text.
 */
export function ListingCard({ listing, checkIn, checkOut, host }: Props) {
  const nights = checkOut - checkIn;

  return (
    <article className="card overflow-hidden hover:border-ink-muted transition-colors group">
      <Link href={`/listing/${listing.id}`}
            className="block sm:flex sm:gap-5 sm:p-3 active:bg-paper/60">
        <Cover listing={listing} />

        <div className="min-w-0 flex-1 flex flex-col p-4 sm:p-0 sm:py-1 sm:pr-2">
          <FitsStamp flexibleNights={listing.flexibleNights} />

          <h3 className="mt-2 text-[1.1875rem] leading-snug font-semibold tracking-[-0.015em] line-clamp-2">
            {listing.title}
          </h3>
          <Area area={listing.area} />

          <p className="mt-2.5 text-sm text-petrol font-medium">
            Free {formatRange(checkIn, checkOut)}
            <span className="text-ink-muted font-normal"> · your {nights} {nights === 1 ? "night" : "nights"}</span>
          </p>

          <StayPrice listing={listing} nights={nights} />

          <Facts listing={listing} />

          {host && <HostLine host={host} />}
        </div>
      </Link>
    </article>
  );
}

/**
 * A listing that doesn't fit as posted, with exactly what doesn't fit. It
 * never says "available": the host would have to agree to something first.
 */
export function NearMissCard({ listing, checkIn, checkOut, host }:
  Props & { listing: ResultListing & { near: NearMiss } }) {
  const nights = checkOut - checkIn;

  return (
    <article className="card overflow-hidden border-dashed hover:border-ink-muted transition-colors group">
      <Link href={`/listing/${listing.id}`}
            className="block sm:flex sm:gap-5 sm:p-3 active:bg-paper/60">
        <Cover listing={listing} muted />

        <div className="min-w-0 flex-1 flex flex-col p-4 sm:p-0 sm:py-1 sm:pr-2">
          {/* The reason leads: it is the most useful thing on the card. */}
          <div className="rounded-[3px] bg-gold-tint/70 border border-dashed border-[#E9C68F] px-3 py-2">
            <p className="font-retro text-[0.9375rem] leading-none tracking-[0.06em] uppercase text-flexible">
              What doesn&apos;t fit
            </p>
            <ul className="mt-1.5 space-y-0.5">
              {listing.near.shortfalls.map((s, i) => (
                <li key={i} className="text-sm text-ink flex items-start gap-2">
                  <span aria-hidden className="mt-[0.5rem] size-1.5 rounded-full bg-flexible shrink-0" />
                  {explainShortfall(s, listing.currency)}
                </li>
              ))}
            </ul>
          </div>

          <h3 className="mt-3 text-[1.1875rem] leading-snug font-semibold tracking-[-0.015em] line-clamp-2">
            {listing.title}
          </h3>
          <Area area={listing.area} />

          <HostFree listing={listing} />

          <StayPrice listing={listing} nights={nights} conditional />

          <Facts listing={listing} />

          {host && <HostLine host={host} />}
        </div>
      </Link>
    </article>
  );
}

/** "Fits your dates": a small stamp, so exact matches read at a glance. */
function FitsStamp({ flexibleNights }: { flexibleNights: number }) {
  return (
    <p className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
      <span className="inline-flex items-center gap-1.5 rounded-[3px] bg-petrol px-2 py-[0.1875rem]
                       font-retro text-[0.9375rem] leading-none tracking-[0.06em] uppercase text-white">
        <svg viewBox="0 0 12 12" width={11} height={11} aria-hidden>
          <path d="M2 6.3l2.6 2.5L10 3.4" fill="none" stroke="currentColor" strokeWidth={1.8}
                strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        Fits your dates
      </span>
      {flexibleNights > 0 && (
        <span className="text-xs text-flexible"
              title="The host marked these nights as not yet certain: worth asking about">
          {flexibleNights} {flexibleNights === 1 ? "night" : "nights"} still to confirm
        </span>
      )}
    </p>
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
function StayPrice({ listing, nights, conditional = false }:
  { listing: ResultListing; nights: number; conditional?: boolean }) {
  const quote = quoteForStay(listing, nights);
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
function Facts({ listing }: { listing: ResultListing }) {
  const facts = [
    listing.roomType === "whole_flat"
      ? "Whole flat"
      : listing.flatmateCount ? `Shared with ${listing.flatmateCount}` : "Shared flat",
    `sleeps ${listing.maxGuests}`,
  ];
  return (
    <p className="mt-2.5 text-xs text-ink-muted flex flex-wrap items-center gap-x-2 gap-y-1">
      <span>{facts.join(" · ")}</span>
      {listing.flintaOnly && (
        <span className="badge bg-flinta-soft text-flinta" title="This place is offered to FLINTA people only">
          FLINTA only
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
      ? ` · stays of ${listing.minNights ?? 1}–${listing.maxNights ?? "any"} nights`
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
      <span className="truncate">Shared by <span className="text-ink font-medium">{host.name ?? "a member"}</span></span>
      {host.idChecked && <VerifiedMark size={13} className="shrink-0" />}
    </p>
  );
}

function Cover({ listing, muted = false }: { listing: ResultListing; muted?: boolean }) {
  const frame =
    "relative overflow-hidden shrink-0 bg-paper border-line " +
    "aspect-[3/2] w-full border-b sm:aspect-[4/3] sm:w-60 md:w-64 sm:border-0 sm:self-start v3-thumb " +
    (muted ? "sm:opacity-90 " : "");

  // No photo yet: a quiet paper print with the lion, not a grey hole. Shorter
  // on phones, so it doesn't push the details off the screen.
  if (!listing.coverPhotoKey) {
    return (
      <div className={frame.replace("aspect-[3/2]", "aspect-[3/1]") + " grid place-items-center"}
           style={{ backgroundImage: "var(--v3-grain)" }}>
        <div className="flex flex-col items-center gap-2 text-petrol/55">
          <PixelLion size={30} />
          <span className="font-retro text-[0.9375rem] leading-none tracking-[0.08em] uppercase text-ink-muted">
            No photo yet
          </span>
        </div>
      </div>
    );
  }

  return (
    <div className={frame}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={photoUrl(listing.coverPhotoKey, 800)} alt=""
           className="size-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.02]" loading="lazy" />
      {/* When it was shared, as a film imprint. Not when the photo was taken. */}
      <DateStamp date={listing.createdAt} className="absolute right-2.5 bottom-2 sm:text-[1.125rem]" />
    </div>
  );
}
