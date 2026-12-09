import { Suspense } from "react";
import Link from "next/link";
import { BackLink } from "@/components/v6/back-link";
import { WindowTitleBar } from "@/components/v6/window-title-bar";
import { HomeSearchCard } from "@/components/home-search-card";
import { SearchForm } from "@/components/search-form";
import { ProgressiveList } from "@/components/progressive-list";
import { currencyFor } from "@/lib/currency";
import { formatRange, toDayNumber } from "@/lib/dates";
import { matchPeople, type PeopleCriteria, type PeopleMatch } from "@/lib/people-search";
import { formatRate, isPricePeriod } from "@/lib/pricing";
import { listMemberSearches, REQUEST_ROOM_LABEL, type HousingRequest } from "@/lib/requests";

type Raw = Record<string, string | string[] | undefined>;
type Row = Awaited<ReturnType<typeof listMemberSearches>>[number];
type Flat = HousingRequest & { member: Row["member"] };

function str(v: string | string[] | undefined): string | null {
  return typeof v === "string" && v !== "" ? v : null;
}

function day(v: string | null): number | null {
  if (!v) return null;
  try { return toDayNumber(v); } catch { return null; }
}

/** The host's side of the search fields, from the URL. */
export function peopleCriteria(raw: Raw): PeopleCriteria {
  const checkIn = day(str(raw.checkIn));
  const checkOut = day(str(raw.checkOut));
  const dates = checkIn !== null && checkOut !== null && checkOut > checkIn;
  const lat = Number(raw.lat);
  const lng = Number(raw.lng);
  const city = str(raw.city);
  const price = Number(raw.maxPrice);
  const unit = str(raw.budgetUnit);
  const roomType = str(raw.roomType);
  const guests = Number(raw.guests);
  return {
    checkIn: dates ? checkIn : null,
    checkOut: dates ? checkOut : null,
    guests: Number.isInteger(guests) && guests >= 1 ? guests : null,
    near: city && Number.isFinite(lat) && Number.isFinite(lng) && raw.lat && raw.lng ? { lat, lng } : null,
    // A price is in the place's currency, so it needs a place, as on Places.
    priceCents: city && price > 0 ? Math.round(price * 100) : null,
    pricePeriod: isPricePeriod(unit) ? unit : "night",
    currency: city ? currencyFor(str(raw.country)) : null,
    roomType: roomType === "whole_flat" || roomType === "shared" ? roomType : null,
  };
}

/**
 * Explore → People: who is looking for a home, for hosts. Everyone sees the
 * whole search; getting in touch is for members.
 */
export async function PeopleView({ raw }: { raw: Raw }) {
  const c = peopleCriteria(raw);
  const rows: Flat[] = (await listMemberSearches()).map(({ request, member }) => ({ ...request, member }));
  const { exact, near } = matchPeople(rows, c);
  const dated = c.checkIn != null && c.checkOut != null;
  const filtered = dated || c.near || c.priceCents != null || c.roomType || c.guests && c.guests > 1;
  const nights = dated ? c.checkOut! - c.checkIn! : 0;
  const place = str(raw.city);

  const card = ({ request: r, reasons }: PeopleMatch<Flat>) => (
    <div key={r.id}>
      <HomeSearchCard href={`/requests/${r.id}`} member={r.member}
        city={r.city} checkIn={r.checkIn} checkOut={r.checkOut} guests={r.guests}
        roomLabel={REQUEST_ROOM_LABEL[r.roomType]} areas={r.areas}
        note={r.note}
        budget={r.maxBudgetCents !== null && r.budgetPeriod ? formatRate(r.maxBudgetCents, r.budgetPeriod, r.currency) : null} />
      {reasons.length > 0 && (
        <p className="mt-2 border-l-2 border-gold pl-3 text-sm text-ink">{reasons.join(" · ")}</p>
      )}
    </div>
  );

  return (
    <div className="mx-auto max-w-2xl px-5 pt-4 pb-10 lg:pt-10">
      <div className="mb-2"><BackLink href="/" /></div>
      <h1 className="v6-h1 mt-2">Share your home.</h1>
      <section aria-label="Post your home"
               className="mt-5 border border-petrol-deep bg-[#FFFCF6] shadow-[4px_4px_0_var(--color-line-strong)]">
        <WindowTitleBar label="Your place" />
        <div className="px-5 py-5 sm:px-6">
          <p className="text-[1.0625rem] font-medium text-ink">Have a room or a flat free?</p>
          <p className="mt-1 text-[0.9375rem] text-ink-muted">Post it in a few steps. Members find it by their dates.</p>
          <Link href="/new" className="btn btn-primary mt-4 !flex w-full !min-h-12">Post your home</Link>
        </div>
      </section>

      <section aria-labelledby="people-fit" className="mt-12 border-t border-line pt-8">
        <h2 id="people-fit" className="v6-h2">Or see who&apos;s looking</h2>
        <p className="mt-1.5 max-w-prose text-sm text-ink-muted">
          {!filtered
            ? exact.length === 0 ? "No open home searches yet." : `${exact.length} ${exact.length === 1 ? "member is" : "members are"} looking for a place, newest first.`
            : exact.length === 0 ? "Nobody fits that exactly."
            : <>{`${exact.length} ${exact.length === 1 ? "person fits" : "people fit"}. `}
                {dated ? `Their whole stay is inside ${formatRange(c.checkIn!, c.checkOut!)}, ${nights} ${nights === 1 ? "night" : "nights"}` : "Their search fits what you entered"}
                {place ? `, looking in or near ${place}` : ""}.</>}
        </p>

        {/* Hosts see people straight away; matching to their dates is optional. */}
        <details open={Boolean(filtered)} className="group mt-4 border border-petrol-deep bg-[#FFFCF6] shadow-[3px_3px_0_var(--color-line-strong)]">
          <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 px-4 text-[0.9375rem] font-medium text-petrol [&::-webkit-details-marker]:hidden">
            <span aria-hidden className="grid size-4 shrink-0 place-items-center border border-current">
              <svg viewBox="0 0 12 12" width="12" height="12" fill="currentColor" shapeRendering="crispEdges">
                <path d="M2 5h8v2H2z" />
                <path d="M5 2h2v8H5z" className="group-open:hidden" />
              </svg>
            </span>
            Match to my dates
            {filtered && <Link href="/search/people" className="ml-auto text-sm font-normal text-ink-muted underline underline-offset-2">Clear</Link>}
          </summary>
          <div className="-mt-2 border-t border-dashed border-line-strong">
            <Suspense fallback={<div className="h-64 animate-pulse bg-[#EEE9DF]" />}>
              <SearchForm />
            </Suspense>
          </div>
        </details>

        {exact.length > 0 && (
          <div className="mt-6 space-y-3"><ProgressiveList noun="people">{exact.map(card)}</ProgressiveList></div>
        )}
      </section>

      {near.length > 0 && (
        <section aria-labelledby="people-close" className="mt-12">
          <h2 id="people-close" className="v6-h2">Not quite, but close.</h2>
          <p className="mt-1.5 max-w-prose text-sm text-ink-muted">
            Each one says what doesn&apos;t fit. Plans are sometimes flexible, so it can be worth asking.
          </p>
          <div className="mt-4 space-y-3">
            <ProgressiveList initial={5} step={5} noun="near matches">{near.map(card)}</ProgressiveList>
          </div>
        </section>
      )}
    </div>
  );
}
