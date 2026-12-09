import { Suspense } from "react";
import Link from "next/link";
import { ExploreTabs } from "@/components/explore-navigation";
import { HistoryBack } from "@/components/v6/history-back";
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
 * Explore → People: who is looking for a home, for hosts. Visitors see the
 * basics (city, dates, budget, type); names, areas and notes are for members.
 */
export async function PeopleView({ raw, showMemberDetails }: { raw: Raw; showMemberDetails: boolean }) {
  const c = peopleCriteria(raw);
  const rows: Flat[] = (await listMemberSearches()).map(({ request, member }) => ({ ...request, member }));
  const { exact, near } = matchPeople(rows, c);
  const dated = c.checkIn != null && c.checkOut != null;
  const filtered = dated || c.near || c.priceCents != null || c.roomType || c.guests && c.guests > 1;
  const nights = dated ? c.checkOut! - c.checkIn! : 0;
  const place = str(raw.city);

  const card = ({ request: r, reasons }: PeopleMatch<Flat>) => (
    <div key={r.id}>
      <HomeSearchCard href={`/requests/${r.id}`} member={showMemberDetails ? r.member : undefined}
        city={r.city} checkIn={r.checkIn} checkOut={r.checkOut} guests={r.guests}
        roomLabel={REQUEST_ROOM_LABEL[r.roomType]} areas={showMemberDetails ? r.areas : undefined}
        note={showMemberDetails ? r.note : undefined}
        budget={r.maxBudgetCents !== null && r.budgetPeriod ? formatRate(r.maxBudgetCents, r.budgetPeriod, r.currency) : null} />
      {reasons.length > 0 && (
        <p className="mt-2 border-l-2 border-gold pl-3 text-sm text-ink">{reasons.join(" · ")}</p>
      )}
    </div>
  );

  return (
    <div className="mx-auto max-w-2xl px-5 pt-4 pb-10 lg:pt-10">
      <div className="mb-2"><HistoryBack fallback="/" /></div>
      <ExploreTabs active="people" params={raw} />
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
        <div>
          <h1 className="v6-h1 mt-2">Find someone to host.</h1>
          <p className="mt-2 max-w-md text-[0.9375rem] text-ink-muted">
            Members looking for a home. Tell us what you have free, and we&apos;ll show who fits.
          </p>
        </div>
        <Link href="/new" className="btn btn-primary">Post your home</Link>
      </div>
      <div className="mt-6 -mx-4">
        <Suspense fallback={<div className="h-64 animate-pulse bg-[#EEE9DF]" />}>
          <SearchForm />
        </Suspense>
      </div>

      <section aria-labelledby="people-fit" className="mt-10">
        <p className="v6-edition">{filtered ? "Exact matches" : "Who's looking"}</p>
        <h2 id="people-fit" className="v6-h2 mt-2">
          {!filtered
            ? exact.length === 0 ? "No open home searches yet." : `${exact.length} ${exact.length === 1 ? "person is" : "people are"} looking.`
            : exact.length === 0 ? "Nobody fits that exactly."
            : `${exact.length} ${exact.length === 1 ? "person fits" : "people fit"}${dated ? " your dates" : ""}.`}
        </h2>
        {filtered && exact.length > 0 && (
          <p className="mt-1.5 max-w-prose text-sm text-ink-muted">
            {dated ? `Their whole stay is inside ${formatRange(c.checkIn!, c.checkOut!)}, ${nights} ${nights === 1 ? "night" : "nights"}` : "Their search fits what you entered"}
            {place ? `, looking in or near ${place}` : ""}.
          </p>
        )}
        {exact.length > 0 && (
          <div className="mt-4 space-y-3"><ProgressiveList noun="people">{exact.map(card)}</ProgressiveList></div>
        )}
      </section>

      {near.length > 0 && (
        <section aria-labelledby="people-close" className="mt-12">
          <p className="v6-edition">Near matches</p>
          <h2 id="people-close" className="v6-h2 mt-2">Not quite, but close.</h2>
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
