import Link from "next/link";
import type { ResultListing } from "@/lib/search";
import type { NearMiss } from "@/lib/matching";
import { explainShortfall } from "@/lib/matching";
import { formatRange } from "@/lib/dates";
import { quoteForStay, formatMoney } from "@/lib/pricing";
import { photoUrl } from "@/lib/photos";
import { DateStamp } from "./brand/snapshot";
import { PostKind } from "./post-kind";
import {
  RoomTypeBadge, FlintaBadge, AnmeldungBadge, PetsBadge, DepositBadge, GuestsBadge,
  FlexibleNightsBadge, PriceTag,
} from "./badges";

interface Props {
  listing: ResultListing;
  checkIn: number;
  checkOut: number;
}

/**
 * Cards stack vertically on phones — photo on top, details below — and switch
 * to a compact side-by-side row from `sm` up. Most use is on a phone, where a
 * squeezed thumbnail beside wrapping text reads badly and hides the photo,
 * which is the thing people actually judge a place by.
 */
export function ListingCard({ listing, checkIn, checkOut }: Props) {
  const nights = checkOut - checkIn;
  const quote = quoteForStay(listing, nights);

  return (
    <article className="card overflow-hidden hover:border-ink-muted transition-colors group">
      <Link href={`/listing/${listing.id}`}
            className="block sm:flex sm:gap-5 sm:p-3 active:bg-paper/60">
        <Cover listing={listing} />

        <div className="min-w-0 flex-1 p-4 sm:p-0 sm:pt-1 sm:pr-2">
          <PostKind kind="offer" />
          <div className="mt-1.5 flex items-start justify-between gap-3">
            <h3 className="text-title font-semibold tracking-[-0.01em] sm:truncate">{listing.title}</h3>
            <span className="shrink-0 whitespace-nowrap text-title">
              <PriceTag prices={listing} currency={listing.currency} nights={nights} />
            </span>
          </div>

          <p className="mt-1 text-sm text-petrol font-medium">
            Available {formatRange(checkIn, checkOut)} · {nights} {nights === 1 ? "night" : "nights"}
          </p>
          {quote && (
            <p className="text-xs text-ink-faint">
              about {formatMoney(quote.totalCents, listing.currency)} for your stay
            </p>
          )}

          <div className="mt-2 flex flex-wrap gap-1.5">
            <RoomTypeBadge roomType={listing.roomType} flatmateCount={listing.flatmateCount} />
            <GuestsBadge maxGuests={listing.maxGuests} />
            <DepositBadge depositCents={listing.depositCents} currency={listing.currency} />
            {listing.flintaOnly && <FlintaBadge />}
            {listing.anmeldung && <AnmeldungBadge />}
            {listing.petsAllowed && <PetsBadge />}
            <FlexibleNightsBadge nights={listing.flexibleNights} />
          </div>

          <HostAvailability listing={listing} />
        </div>
      </Link>
    </article>
  );
}

/**
 * A listing that doesn't quite fit — shown with the reason, so the seeker can
 * judge whether to ask anyway. This is the point of the whole site: a group
 * chat surfaces these, a booking site hides them.
 */
export function NearMissCard({ listing, checkIn, checkOut }:
  Props & { listing: ResultListing & { near: NearMiss } }) {
  const nights = checkOut - checkIn;

  return (
    <article className="card overflow-hidden border-dashed hover:border-ink-muted transition-colors">
      <Link href={`/listing/${listing.id}`}
            className="block sm:flex sm:gap-5 sm:p-3 active:bg-paper/60">
        <Cover listing={listing} muted />

        <div className="min-w-0 flex-1 p-4 sm:p-0 sm:pt-1 sm:pr-2">
          <PostKind kind="offer" />
          <div className="mt-1.5 flex items-start justify-between gap-3">
            <h3 className="text-title font-semibold tracking-[-0.01em] sm:truncate text-ink-muted">{listing.title}</h3>
            <span className="shrink-0 whitespace-nowrap text-title">
              <PriceTag prices={listing} currency={listing.currency} nights={nights} />
            </span>
          </div>

          {/* The reason leads — it is the most useful thing on the card. */}
          <ul className="mt-1.5 space-y-0.5">
            {listing.near.shortfalls.map((s, i) => (
              <li key={i} className="text-sm text-flexible flex items-start gap-1.5">
                <span aria-hidden className="mt-1.5 size-1 rounded-full bg-flexible shrink-0" />
                {explainShortfall(s, listing.currency)}
              </li>
            ))}
          </ul>

          <div className="mt-2 flex flex-wrap gap-1.5">
            <RoomTypeBadge roomType={listing.roomType} flatmateCount={listing.flatmateCount} />
            <GuestsBadge maxGuests={listing.maxGuests} />
            {listing.flintaOnly && <FlintaBadge />}
            {listing.anmeldung && <AnmeldungBadge />}
            {listing.petsAllowed && <PetsBadge />}
          </div>

          <HostAvailability listing={listing} />
        </div>
      </Link>
    </article>
  );
}

function Cover({ listing, muted = false }: { listing: ResultListing; muted?: boolean }) {
  const base = "relative bg-paper border-line overflow-hidden shrink-0 " + (muted ? "opacity-80 " : "");

  // A full-bleed banner of nothing wastes most of a phone screen, so listings
  // without a photo get a short strip instead of the image area.
  if (!listing.coverPhotoKey) {
    return (
      <div className={base +
        "h-12 w-full border-b grid place-items-center text-ink-muted text-xs " +
        "sm:h-auto sm:aspect-[4/3] sm:w-44 sm:rounded-md sm:border"}>
        No photo yet
      </div>
    );
  }

  return (
    <div className={base +
      // Phone: a wide banner. Desktop: a 4:3 print beside the text.
      "aspect-[3/2] w-full border-b " +
      "sm:aspect-[4/3] sm:w-44 sm:rounded-md sm:border v3-thumb"}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={photoUrl(listing.coverPhotoKey, 800)} alt=""
           className="size-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.02]" loading="lazy" />
      {/* When it was shared, as a film imprint. Not when the photo was taken. */}
      <DateStamp date={listing.createdAt} className="absolute right-2.5 bottom-2 sm:text-[1.125rem]" />
    </div>
  );
}

/** The host's full availability, as context for negotiating. */
function HostAvailability({ listing }: { listing: ResultListing }) {
  if (listing.blocks.length === 0) return null;

  const shown = listing.blocks.slice(0, 2);
  const rest = listing.blocks.length - shown.length;
  const stay =
    listing.minNights || listing.maxNights
      ? ` · stays ${listing.minNights ?? 1}–${listing.maxNights ?? "any"} nights`
      : "";

  return (
    <p className="mt-2 text-xs text-ink-muted">
      Host free {shown.map((b) => formatRange(b.startDay, b.endDay)).join(", ")}
      {rest > 0 && ` +${rest} more`}
      {stay}
    </p>
  );
}
