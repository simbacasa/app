import { exchangeRateSnapshot } from "@/lib/frankfurter-rates";
import { searchCurrencyFor } from "@/lib/exchange-rates";
import { approximateAmount } from "@/lib/accommodation-cost";
import { explorePublishingCopy } from "@/lib/explore-copy";
import { PublishInvitation } from "@/components/explore/publish-invitation";
import { noticeboardNeighbourhood, noticeboardScope } from "@/lib/noticeboard-search";
import { searchesNeighbourhood } from "@/lib/explore-area";
import { exploreRadius } from "@/lib/explore-radius";
import { postPrefillQuery } from "@/lib/post-prefill";
import { postEditorHref } from "@/lib/my-posts-navigation";
import Link from "next/link";
import { PersonRow } from "@/components/v6/person-row";
import { readHomeTypes } from "@/lib/explore-filters";
import { ProgressiveList } from "@/components/progressive-list";
import { currencyFor } from "@/lib/currency";
import { formatRange, toDayNumber, todayInBerlin } from "@/lib/dates";
import { byFit, criteriaForListing, matchPeople, type PeopleCriteria, type PeopleMatch } from "@/lib/people-search";
import type { OnCards, OnCount } from "./homes-results";
import { MatchSummary } from "./match-summary";
import { readOpenStart, readStayLength, searchRequestsStayLength } from "@/lib/explore-stay";
import { requestPeriods } from "@/lib/request-periods";
import type { User } from "@/db/schema";
import { getListingsByHost } from "@/lib/listings";
import { isPricePeriod } from "@/lib/pricing";
import { listMemberSearches, type HousingRequest } from "@/lib/requests";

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
  const country = str(raw.country);
  const hasPrice = Boolean(city && country && Number.isFinite(price) && price >= 0);
  const fixedStayPrice = hasPrice && unit === "total" && checkIn !== null && checkOut !== null && dates
    ? { cents: Math.round(price * 100), startDay: checkIn, endDay: checkOut } : null;
  const roomType = str(raw.roomType);
  const guests = Number(raw.guests);
  return {
    checkIn: dates ? checkIn : null,
    checkOut: dates ? checkOut : null,
    openEndedStartDay: dates ? null : readOpenStart(raw),
    guests: Number.isInteger(guests) && guests >= 1 && guests <= 20 ? guests : null,
    near: city && Number.isFinite(lat) && Number.isFinite(lng) && raw.lat && raw.lng ? { lat, lng } : null,
    // A price is in the place's currency, so it needs a place, as on Places.
    fixedStayPrice,
    priceCents: hasPrice && unit !== "total" ? Math.round(price * 100) : null,
    requireKnownBudget: true,
    pricePeriod: isPricePeriod(unit) ? unit : "night",
    currency: city && country ? (typeof raw.budgetCurrency === "string" && /^[A-Z]{3}$/.test(raw.budgetCurrency) ? raw.budgetCurrency : currencyFor(country)) : null,
    roomTypes: readHomeTypes(roomType),
  };
}

/** The member's homes that are up and still have free dates, newest first. */
async function ownOffers(userId: string) {
  return (await getListingsByHost(userId)).filter((l) => l.status === "published" && !l.expired && (l.blocks.length > 0 || l.openEndedStartDay !== null));
}

/**
 * Who's looking: members' open home searches, for hosts. Filters are the
 * host's own fields. A member with a home up sees everyone ranked by fit
 * with it, with the meter; "Newest" or their own filters switch that off.
 * Signed-in people see the whole search; names and getting in touch are for members.
 */
export async function PeopleResults({ raw, sortControl, viewer, searches, empty, illustratedTail, locationNames, onCount, onCards }: {
  onCount?: OnCount;
  onCards?: OnCards;
  locationNames?: readonly string[];
  raw: Raw;
  sortControl?: React.ReactNode;
  viewer: User | null;
  searches: Row[];
  empty: React.ReactNode;
  illustratedTail?: React.ReactNode;
}) {
  const length = readStayLength(raw);
  const today = todayInBerlin();
  const scope = noticeboardScope(raw, locationNames);
  const radius = exploreRadius(raw);
  const urlCriteria = peopleCriteria({ ...raw, city: raw.city ?? (scope.city || undefined), country: raw.country ?? scope.country });
  if (radius) urlCriteria.near = radius;
  const filtered = Boolean(scope.districts.length || raw.swap === "1" || length || urlCriteria.checkIn != null || urlCriteria.openEndedStartDay != null || urlCriteria.near || urlCriteria.priceCents != null || urlCriteria.fixedStayPrice
    || urlCriteria.roomTypes?.length || urlCriteria.guests != null);

  // Ranked by fit with the member's own home, unless they filter or ask for newest.
  const offers = viewer?.idCheckStatus === "verified" && !filtered && (raw.sort === "fit" || typeof raw.offer === "string") ? await ownOffers(viewer.id).catch(() => []) : [];
  const offer = offers.find((l) => String(l.id) === str(raw.offer)) ?? offers[0] ?? null;
  const c = offer ? criteriaForListing(offer) : urlCriteria;

  const rows: Flat[] = searches.map(({ request, member }) => ({ ...request, member }));
  const selectedAreas = new Set(scope.districts.map(noticeboardNeighbourhood));
  const candidates = rows.filter((r) => r.seekerId !== viewer?.id
    && (!length || searchRequestsStayLength(requestPeriods(r), length, today, r.flexibleDuration, r.checkOut === null ? { startDay: r.checkIn, minimumNights: r.openEndedMinimumNights, flexible: r.datesFlexible } : undefined))
    && (radius || (locationNames ? locationNames.some(name => name.toLowerCase() === r.city.toLowerCase())
      : !scope.city || r.city.toLowerCase() === scope.city.toLowerCase()))
    && (radius || !scope.country || r.country === scope.country)
    && searchesNeighbourhood(r.areas, selectedAreas));
  const locale = raw.lang === "de" ? "de" : "en";
  const rates = c.currency && candidates.some(request => request.maxBudgetCents !== null && request.currency !== c.currency)
    && (c.priceCents != null || c.prices || c.fixedStayPrice) ? await exchangeRateSnapshot() : null;
  const { exact, near } = matchPeople(candidates, { ...c, exchangeRates: rates }, locale);
  const dated = c.checkIn != null && c.checkOut != null;
  const nights = dated ? c.checkOut! - c.checkIn! : 0;
  const place = str(raw.city) ?? (scope.area || scope.city || null);
  const ranked = offer ? byFit([...exact, ...near]) : exact;
  // Nothing to filter or rank by: Explore shows its newest-first board.
  if (!filtered && !offer) return null;
  onCount?.(ranked.length, offer ? 0 : near.length, !offer);
  if ((offer ? ranked.length : exact.length + near.length) === 0) return <>{empty}</>;

  const urlQuery = new URLSearchParams(Object.entries(raw).filter((e): e is [string, string] => typeof e[1] === "string")).toString();
  // Next to a budget in another currency, once there is a price to compare it with.
  const approximateBudget = (r: Flat) => {
    const own = searchCurrencyFor(r.currency, c.currency, rates, today);
    return own && r.maxBudgetCents !== null ? approximateAmount(r.maxBudgetCents, own, locale) : null;
  };
  const card = ({ request: r, reasons, fit, unknown, homeIncomplete }: PeopleMatch<Flat>, meter: boolean) => (
    <PersonRow key={r.id} request={r} approximateBudget={approximateBudget(r)} member={r.member} viewer={viewer} locale={locale}
      match={(meter || reasons.length > 0) && <MatchSummary against={offer ? "home" : "filters"} editHref={offer && homeIncomplete ? postEditorHref(`/listing/${offer.id}`, null, "detail", locale === "de") : null} fit={fit} unknown={unknown} reasons={reasons} locale={locale} />}
      href={filtered && !offer ? `/requests/${r.id}?${new URLSearchParams({ ...(locale === "de" ? { lang: locale } : {}), fromPeople: `/search/people?${urlQuery}` })}` : undefined} />
  );

  if (onCards) {
    const close = raw.sort === "newest" ? near : byFit(near);
    onCards([...ranked.map(match => ({ key: match.request.id, card: card(match, Boolean(offer)) })),
      ...(offer ? [] : close.map(match => ({ key: match.request.id, card: card(match, true) })))]);
    return null;
  }

  const copy = explorePublishingCopy[raw.lang === "de" ? "de" : "en"];
  return (
    <>
    {sortControl}
    <div className="pb-10">
      <section aria-labelledby={ranked.length === 0 && !offer ? "people-fit" : undefined} className="mt-4">
        {offer ? (
          <div className="mb-4 border-y border-dashed border-line-strong py-3 text-sm">
            <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
              <span className="text-ink">Sorted by fit with your home: <strong className="font-medium">{offer.title}</strong></span>
            </div>
            {offers.length > 1 && (
              <details className="mt-1">
                <summary className="v6-link action-text inline-flex min-h-9 cursor-pointer items-center">Another of your homes</summary>
                <ul className="mt-1 space-y-1">
                  {offers.filter((l) => l.id !== offer.id).map((l) => (
                    <li key={l.id}><Link href={`/explore?tab=people&offer=${l.id}`} className="v6-link">{l.title}</Link></li>
                  ))}
                </ul>
              </details>
            )}
          </div>
        ) : null}
        {ranked.length === 0 && !offer && (
          <h2 id="people-fit" className="explore-lit v6-h2">{place ? copy.noMatches("people", place) : "Nobody fits that exactly."}</h2>
        )}
        {(offer || exact.length > 0) && (
          <p className="max-w-prose text-sm text-ink-muted">
            {offer
              ? `Best fit first, for ${formatRange(c.checkIn!, c.checkOut!)} in ${offer.city}. Each one says what doesn't fit.`
              : <>{dated ? `Their whole stay is inside ${formatRange(c.checkIn!, c.checkOut!)}, ${nights} ${nights === 1 ? "night" : "nights"}` : "Their search fits what you entered"}
                  {place ? `, looking in or near ${place}` : ""}.</>}
          </p>
        )}
        {ranked.length === 0 && !offer && (
          <PublishInvitation kind="offer" prefill={postPrefillQuery({ ...raw, city: raw.city ?? (scope.city || undefined) })}
            locale={raw.lang === "de" ? "de" : "en"} />
        )}
        {ranked.length > 0 && (
          <div className="mt-4"><ProgressiveList hideCounts grid>{ranked.map((m) => card(m, Boolean(offer)))}</ProgressiveList></div>
        )}
      </section>

      {!offer && near.length > 0 && (
        <section aria-labelledby="people-close" className="mt-8 border-t border-dashed border-line-strong pt-5">
          <h2 id="people-close" className="v6-h3">Not quite, but close</h2>
          <p className="mt-1 max-w-prose text-sm text-ink-muted">
            {raw.sort === "newest" ? "Newest first. " : "Best fit first. "}Each one says what doesn&apos;t fit; plans are sometimes flexible, so it can be worth asking.
          </p>
          <div className="mt-4">
            <ProgressiveList hideCounts initial={5} step={5} grid>{(raw.sort === "newest" ? near : byFit(near)).map((m) => card(m, true))}</ProgressiveList>
          </div>
        </section>
      )}
    </div>
    {illustratedTail}
    </>
  );
}
