import { Suspense } from "react";
import Link from "next/link";
import { BackLink } from "@/components/v6/back-link";
import { HomeSearchCard } from "@/components/home-search-card";
import { SearchForm } from "@/components/search-form";
import { PeopleSummary } from "@/components/search-summary";
import { ProgressiveList } from "@/components/progressive-list";
import { currencyFor } from "@/lib/currency";
import { formatRange, toDayNumber } from "@/lib/dates";
import { byFit, criteriaForListing, matchPeople, type PeopleCriteria, type PeopleMatch } from "@/lib/people-search";
import { FitMeter } from "@/components/listing-card";
import { getListingsByHost } from "@/lib/listings";
import { currentUser } from "@/lib/session";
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

/** The member's homes that are up and still have free dates, newest first. */
async function ownOffers(userId: string) {
  return (await getListingsByHost(userId)).filter((l) => l.status === "published" && !l.expired && l.blocks.length > 0);
}

/**
 * Who's looking: members' open home searches, for hosts. Filters are the
 * host's own fields. A member with a home up sees everyone ranked by fit
 * with it, with the meter; "Newest" or their own filters switch that off.
 * Everyone sees the whole search; getting in touch is for members.
 */
export async function PeopleView({ raw }: { raw: Raw }) {
  const viewer = await currentUser().catch(() => null);
  const urlCriteria = peopleCriteria(raw);
  const filtered = Boolean(urlCriteria.checkIn != null || urlCriteria.near || urlCriteria.priceCents != null
    || urlCriteria.roomType || (urlCriteria.guests && urlCriteria.guests > 1));

  // Ranked by fit with the member's own home, unless they filter or ask for newest.
  const offers = viewer && !filtered && raw.sort !== "newest" ? await ownOffers(viewer.id).catch(() => []) : [];
  const offer = offers.find((l) => String(l.id) === str(raw.offer)) ?? offers[0] ?? null;
  const c = offer ? criteriaForListing(offer) : urlCriteria;

  const rows: Flat[] = (await listMemberSearches()).map(({ request, member }) => ({ ...request, member }));
  const { exact, near } = matchPeople(viewer ? rows.filter((r) => r.seekerId !== viewer.id) : rows, c);
  const dated = c.checkIn != null && c.checkOut != null;
  const nights = dated ? c.checkOut! - c.checkIn! : 0;
  const place = str(raw.city);
  const ranked = offer ? byFit([...exact, ...near]) : exact;

  const urlQuery = new URLSearchParams(Object.entries(raw).filter((e): e is [string, string] => typeof e[1] === "string")).toString();
  const card = ({ request: r, reasons, fit }: PeopleMatch<Flat>, meter: boolean) => (
    <div key={r.id} className="pt-4">
      {meter && <div className="mb-2"><FitMeter percent={fit} /></div>}
      <HomeSearchCard href={filtered && !offer ? `/requests/${r.id}?${new URLSearchParams({ fromPeople: `/search/people?${urlQuery}` })}` : `/requests/${r.id}`} member={r.member}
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
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
        <h1 className="v6-h1 mt-2">Who&apos;s looking.</h1>
        <Link href="/new" className="v6-link inline-flex min-h-11 items-center text-sm">Post your home ›</Link>
      </div>
      <p className="mt-2 max-w-md text-[0.9375rem] text-ink-muted">
        Members looking for a place, and when they need it. Filter by what you have free.
      </p>

      {/* The host's filters: the form until there are some, then one line to edit them. */}
      {filtered ? (
        <div className="mt-5">
          <PeopleSummary
            line1={`${place ?? "Anywhere"} · ${urlCriteria.checkIn != null && urlCriteria.checkOut != null ? formatRange(urlCriteria.checkIn, urlCriteria.checkOut) : "any dates"}`}
            line2={[
              `room for ${urlCriteria.guests ?? 1}`,
              urlCriteria.priceCents != null && urlCriteria.currency ? `your price ${formatRate(urlCriteria.priceCents, urlCriteria.pricePeriod ?? "night", urlCriteria.currency)}` : "any price",
              urlCriteria.roomType === "whole_flat" ? "whole flat" : urlCriteria.roomType === "shared" ? "room in a shared flat" : "any type",
            ].join(" · ")} />
        </div>
      ) : (
        <div className="mt-5 -mx-4">
          <Suspense fallback={<div className="h-64 animate-pulse bg-[#EEE9DF]" />}>
            <SearchForm />
          </Suspense>
        </div>
      )}

      <section aria-labelledby="people-fit" className="mt-8">
        {offer ? (
          <div className="mb-4 border-y border-dashed border-line-strong py-3 text-sm">
            <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
              <span className="text-ink">Sorted by fit with your home: <strong className="font-medium">{offer.title}</strong></span>
              <Link href="/search/people?sort=newest" className="v6-link ml-auto">Newest first</Link>
            </div>
            {offers.length > 1 && (
              <details className="mt-1">
                <summary className="v6-link inline-flex min-h-9 cursor-pointer items-center">Another of your homes</summary>
                <ul className="mt-1 space-y-1">
                  {offers.filter((l) => l.id !== offer.id).map((l) => (
                    <li key={l.id}><Link href={`/search/people?offer=${l.id}`} className="v6-link">{l.title}</Link></li>
                  ))}
                </ul>
              </details>
            )}
          </div>
        ) : viewer && !filtered && raw.sort === "newest" && (
          <div className="mb-4 border-y border-dashed border-line-strong py-3 text-sm">
            <Link href="/search/people" className="v6-link">Sort by fit with your home</Link>
          </div>
        )}
        <h2 id="people-fit" className="v6-h2">
          {offer
            ? ranked.length === 0 ? "Nobody's search fits your home yet." : `${ranked.length} ${ranked.length === 1 ? "person" : "people"} near your dates.`
            : !filtered
            ? exact.length === 0 ? "No open home searches yet." : `${exact.length} ${exact.length === 1 ? "member is" : "members are"} looking.`
            : exact.length === 0 ? "Nobody fits that exactly."
            : `${exact.length} ${exact.length === 1 ? "person fits" : "people fit"}.`}
        </h2>
        <p className="mt-1.5 max-w-prose text-sm text-ink-muted">
          {offer
            ? `Best fit first, for ${formatRange(c.checkIn!, c.checkOut!)} in ${offer.city}. Each one says what doesn't fit.`
            : !filtered ? "Newest first."
            : exact.length === 0 ? null
            : <>{dated ? `Their whole stay is inside ${formatRange(c.checkIn!, c.checkOut!)}, ${nights} ${nights === 1 ? "night" : "nights"}` : "Their search fits what you entered"}
                {place ? `, looking in or near ${place}` : ""}.</>}
        </p>
        {ranked.length > 0 && (
          <div className="mt-4 space-y-5"><ProgressiveList noun="people">{ranked.map((m) => card(m, Boolean(offer)))}</ProgressiveList></div>
        )}
      </section>

      {!offer && near.length > 0 && (
        <section aria-labelledby="people-close" className="mt-12">
          <h2 id="people-close" className="v6-h2">Not quite, but close.</h2>
          <p className="mt-1.5 max-w-prose text-sm text-ink-muted">
            Each one says what doesn&apos;t fit. Plans are sometimes flexible, so it can be worth asking.
          </p>
          <div className="mt-4 space-y-5">
            <ProgressiveList initial={5} step={5} noun="near matches">{byFit(near).map((m) => card(m, true))}</ProgressiveList>
          </div>
        </section>
      )}
    </div>
  );
}
