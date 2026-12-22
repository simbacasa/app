import { neighbourhoodFitReason } from "@/lib/neighbourhood-fit";
import { matchConfirmationReasons } from "@/lib/match-certainty";
import { recurringCostsUnknown, unknownRecurringCostCopy } from "@/lib/accommodation-cost";
import { currencyFor } from "@/lib/currency";
import { formatRequestedPeriods, requestPeriods } from "@/lib/request-periods";
import { PreviewContactRow } from "@/components/member-contact-row";
import { explorePublishingCopy } from "@/lib/explore-copy";
import { PublishInvitation } from "@/components/explore/publish-invitation";
import { exploreRadius } from "@/lib/explore-radius";
import { noticeboardScope } from "@/lib/noticeboard-search";
import { PublishingQuickStart } from "@/components/publishing-quick-start";
import { redirect } from "next/navigation";
import Link from "next/link";
import { OpenEndedMatches } from "@/components/open-ended-matches";
import { formatFlexibleDuration } from "@/lib/flexible-search";
import { runSearch, parseBbox, hostsForListings } from "@/lib/search";
import { currentUser, isMember } from "@/lib/session";
import { getRequestsBySeeker, isActiveRequest, SEARCH_RADIUS_M } from "@/lib/requests";
import { ownSearchQuery } from "@/lib/own-search";
import { fitPercent } from "@/lib/fit-meter";
import { postPrefillQuery } from "@/lib/post-prefill";
import { approximatePin } from "@/lib/visibility";
import { searchSchema } from "@/lib/validation";
import { fromDayNumber, toDayNumber, todayInBerlin } from "@/lib/dates";
import { budgetPerNight, isPricePeriod, nightsPerPeriod } from "@/lib/pricing";
import { readHomePreferences, readHomeTypes } from "@/lib/explore-filters";
import { RetroError } from "@/components/v6/retro-error";
import { HomeRow } from "@/components/v6/home-row";
import { MatchSummary } from "./match-summary";
import { explainShortfall, type NearMiss } from "@/lib/matching";
import type { ResultListing } from "@/lib/search";
import { SearchResultsMap } from "@/components/search-results-map";
import { MobileMapToggle } from "@/components/mobile-map-toggle";
import { ProgressiveList } from "@/components/progressive-list";
import { formatRange } from "@/lib/dates";
import { swapListingIds, swapOffersOf, hostSearchesFor, findBothWays } from "@/lib/swap";

type Raw = Record<string, string | string[] | undefined>;

/**
 * Explore → Homes with a search: what fits, then what comes close, each
 * with its fit and reasons, beside the map. Returns null with no dates, so
 * Explore shows its newest-first board instead. A member with a search post
 * gets homes ranked by fit with it unless they ask for newest.
 */
export async function HomesResults({ raw, sortControl, empty, illustratedTail, locationNames }: { raw: Raw; locationNames?: readonly string[]; sortControl?: React.ReactNode; empty: React.ReactNode; illustratedTail?: React.ReactNode }) {

  const viewer = await currentUser().catch(() => null);
  const full = viewer !== null && isMember(viewer) && !viewer.isBanned;
  const swapOnly = full && raw.swap === "1";

  // A member with a search post up: homes ranked by fit with it, unless they
  // asked for the plain form ("Search something else").
  const ownSearches = viewer?.idCheckStatus === "verified"
    ? (await getRequestsBySeeker(viewer.id).catch(() => [])).filter((r) => isActiveRequest(r))
    : [];
  if (!raw.checkIn && !raw.checkOut && typeof raw.mine === "string" && ownSearches.length > 0) {
    // The one just posted (or picked), else the first; a just-posted note comes along.
    const pick = ownSearches.find((r) => String(r.id) === raw.mine) ?? ownSearches[0];
    const q = ownSearchQuery(pick);
    if (raw.lang === "de") q.set("lang", "de");
    if (typeof raw.posted === "string") q.set("posted", raw.posted);
    redirect(`/explore?${q}`);
  }
  const mine = ownSearches.find((r) => String(r.id) === raw.mine) ?? null;
  const scope = noticeboardScope(raw, locationNames);
  const radius = exploreRadius(raw);
  const savedQuery = mine ? ownSearchQuery(mine) : null;
  const savedLocation = Boolean(mine && raw.city === mine.city && raw.bbox === savedQuery?.get("bbox")
    && !radius && !scope.city);
  const near = savedLocation && mine ? { lat: mine.cityLat, lng: mine.cityLng, radiusM: SEARCH_RADIUS_M } : radius;
  const scopedLocation = near && !scope.districts.length ? undefined : scope;
  const filterKeys = ["maxPrice", "budgetUnit", "budgetCurrency", "roomType", "guests", "amenities",
    "pets", "anmeldung", "flintaOnly", "furnished", "smokeFree", "utilities", "swap"] as const;
  const hasOverrides = Boolean(mine && (!savedLocation || filterKeys.some(key => (raw[key] ?? null) !== savedQuery?.get(key))));
  const countryForBudget = scope.country || (typeof raw.country === "string" ? raw.country : null);
  const filterCurrency = typeof raw.budgetCurrency === "string" && /^[A-Z]{3}$/.test(raw.budgetCurrency)
    ? raw.budgetCurrency : countryForBudget ? currencyFor(countryForBudget) : "EUR";
  const preferredNeighbourhoods = savedLocation ? mine?.areas : undefined;
  if (mine?.checkOut === null && !raw.checkOut) {
    const budget = typeof raw.maxPrice === "string" && raw.maxPrice.trim() ? Number(raw.maxPrice) : NaN;
    const guests = typeof raw.guests === "string" ? Number(raw.guests) : NaN;
    const request = { ...mine, areas: preferredNeighbourhoods ?? [],
      maxBudgetCents: Number.isFinite(budget) && budget >= 0 ? Math.round(budget * 100) : null,
      budgetPeriod: typeof raw.budgetUnit === "string" && isPricePeriod(raw.budgetUnit) ? raw.budgetUnit : null,
      currency: filterCurrency };
    return <OpenEndedMatches request={request} locale={raw.lang === "de" ? "de" : "en"} browsing={hasOverrides}
      filters={{ scope: scopedLocation, near, roomType: null, roomTypes: readHomeTypes(typeof raw.roomType === "string" ? raw.roomType : null),
        guests: Number.isInteger(guests) && guests >= 1 && guests <= 20 ? guests : null, preferences: readHomePreferences(raw),
        pets: raw.pets === "1", anmeldung: raw.anmeldung === "1", flintaOnly: raw.flintaOnly === "1",
        swapActiveSince: swapOnly ? todayInBerlin() : undefined }} />;
  }
  if (!raw.checkIn && !raw.checkOut) return null;
  const prefill = postPrefillQuery({ ...raw, guests: undefined, city: raw.city ?? (scope.city || undefined) });
  const parsed = searchSchema.safeParse({
    checkIn: raw.checkIn, checkOut: raw.checkOut,
    guests: raw.guests ?? null,
    maxPrice: raw.maxPrice ?? null,
    budgetUnit: typeof raw.budgetUnit === "string" && isPricePeriod(raw.budgetUnit) ? raw.budgetUnit : null,
    flintaOnly: raw.flintaOnly === "1",
    anmeldung: raw.anmeldung === "1", pets: raw.pets === "1",
    bbox: raw.bbox ?? null,
  });

  if (!parsed.success) {
    return (
      <div className="py-6">
        <RetroError title="Check your search">
          {parsed.error.issues[0]?.message ?? "Those dates don't look right."}
        </RetroError>
      </div>
    );
  }

  const q = parsed.data;
  const stay = { checkIn: toDayNumber(q.checkIn), checkOut: toDayNumber(q.checkOut) };
  const budgetUnit = q.budgetUnit ?? "night";
  const budgetCents = q.maxPrice === null ? null : Math.round(q.maxPrice * 100);
  const budgetCurrency = filterCurrency;
  const totalBudgetCents = raw.budgetUnit === "total" ? budgetCents ?? undefined : undefined;
  const savedDates = Boolean(savedQuery && raw.checkIn === savedQuery.get("checkIn") && raw.checkOut === savedQuery.get("checkOut"));
  const results = await runSearch({
    checkIn: toDayNumber(q.checkIn),
    checkOut: toDayNumber(q.checkOut),
    flexibleDuration: savedDates ? mine?.flexibleDuration ?? undefined : undefined,
    flexibleBudgetCents: savedDates && mine?.flexibleDuration ? budgetCents ?? undefined : undefined,
    guests: q.guests,
    maxPricePerNightCents: totalBudgetCents !== undefined || budgetCents === null ? null : budgetPerNight(budgetCents, budgetUnit, stay),
    budgetCurrency: budgetCents !== null ? budgetCurrency : undefined,
    totalBudgetCents,
    budgetPeriod: totalBudgetCents === undefined ? budgetUnit : undefined,
    budgetPeriodNights: totalBudgetCents === undefined ? nightsPerPeriod(budgetUnit, stay) : undefined,
    roomType: null,
    roomTypes: readHomeTypes(typeof raw.roomType === "string" ? raw.roomType : null),
    preferences: readHomePreferences(raw),
    flintaOnly: q.flintaOnly,
    anmeldung: q.anmeldung,
    pets: q.pets,
    bbox: scope.city || near ? null : parseBbox(q.bbox),
    scope: scopedLocation,
    preferredNeighbourhoods,
    near,
    excludeHostId: mine?.seekerId,
    swapOnly,
    includeGallery: Boolean(viewer && !viewer.isBanned),
  });


  // Without an approved account: the area and a rough pin, not the address.
  const { checkIn, checkOut } = results;
  const exact = results.exact.map(approximatePin);
  if (raw.sort === "newest") exact.sort((a, b) => b.createdAt - a.createdAt || b.id - a.id);
  const nearMisses = results.nearMisses.map(approximatePin);
  if (raw.sort === "newest") nearMisses.sort((a, b) => b.createdAt - a.createdAt || b.id - a.id);
  const unknown = (results.budgetUnknown ?? []).map(approximatePin);
  const unconfirmed = (results.unconfirmed ?? []).map(approximatePin);
  if (exact.length === 0 && nearMisses.length === 0 && unknown.length === 0 && unconfirmed.length === 0) return <>{empty}</>;
  // Who's hosting is members-only, like on the listing page.
  const hosts = await hostsForListings([...exact, ...nearMisses, ...unknown, ...unconfirmed].map((l) => l.id)).catch(() => new Map());
  const contactRow = (id: number) => (
    <PreviewContactRow compact kind="offer" listingId={id} member={hosts.get(id)} viewer={viewer} locale={raw.lang === "de" ? "de" : "en"} />
  );
  const nights = checkOut - checkIn;

  // LOCAL DRAFT, swaps: members only, like host identity.
  const resultIds = [...exact, ...nearMisses, ...unknown, ...unconfirmed].map((l) => l.id);
  const swapIds = swapOnly ? new Set(resultIds)
    : await swapListingIds(resultIds).catch(() => new Set<number>());
  const offers = full && viewer?.idCheckStatus === "verified" ? await swapOffersOf(viewer.id).catch(() => []) : [];
  const bothWays = new Map(
    (!mine?.flexibleDuration && offers.length > 0 && viewer
      ? findBothWays(offers, await hostSearchesFor(resultIds, viewer.id).catch(() => []), { checkIn, checkOut })
      : []).map((b) => [b.listingId, b.reason]));
  const returnParams = new URLSearchParams();
  for (const [key, value] of Object.entries(raw)) {
    if (typeof value === "string") returnParams.set(key, value);
  }
  if (budgetCents !== null) returnParams.set("budgetCurrency", budgetCurrency);
  if (preferredNeighbourhoods?.length) returnParams.set("preferredNeighbourhoods", preferredNeighbourhoods.join("|"));
  if (hasOverrides || !mine) returnParams.set("criteria", "browse");
  const searchUrl = `/search?${returnParams}`;
  const twoWayExact = exact.filter((l) => bothWays.has(l.id));
  const twoWayNear = nearMisses.filter((l) => bothWays.has(l.id));
  const restExact = exact.filter((l) => !bothWays.has(l.id));
  const restNear = nearMisses.filter((l) => !bothWays.has(l.id));
  // One list by fit: the exact matches (100%), then the close ones, best first.
  if (raw.sort !== "newest") restNear.sort((a, b) => fitPercent(b.near) - fitPercent(a.near));

  const locale = raw.lang === "de" ? "de" : "en";
  const copy = explorePublishingCopy[locale];
  const renderCard = (listing: ResultListing & { near?: NearMiss }, budgetUnknown = false) => {
    const selectedStay = listing.matchingStay;
    const source = new URLSearchParams(returnParams);
    if (selectedStay) {
      source.set("flexible", "1");
      source.set("checkIn", fromDayNumber(selectedStay.checkIn));
      source.set("checkOut", fromDayNumber(selectedStay.checkOut));
    }
    const params = new URLSearchParams({ fromSearch: selectedStay ? `/search?${source}` : searchUrl });
    if (locale === "de") params.set("lang", locale);
    const reasons = listing.near?.shortfalls.map(reason => explainShortfall(reason, listing.currency)) ?? [];
    if (budgetCents !== null && recurringCostsUnknown(listing)) reasons.push(unknownRecurringCostCopy[locale]);
    if (budgetUnknown && !recurringCostsUnknown(listing)) reasons.push(locale === "de" ? "Budgetvergleich ohne aktuelle Mietdaten oder Wechselkurse nicht möglich." : "A current rent quote and exchange rate are needed to compare this budget.");
    if (listing.near && listing.currency !== budgetCurrency && budgetCents !== null) reasons.push(locale === "de" ? "Währungsumrechnung ist ungefähr." : "Currency conversion is approximate.");
    if (selectedStay) reasons.push(`Possible stay: ${formatRange(selectedStay.checkIn, selectedStay.checkOut, locale)}`);
    const confirmation = matchConfirmationReasons(listing.flexibleNights, q.guests !== null && listing.maxGuests === null, locale);
    const districtReason = neighbourhoodFitReason(listing.neighbourhoodFit, locale);
    if (districtReason) reasons.push(districtReason);
    reasons.push(...confirmation);
    const label = bothWays.get(listing.id) ?? (swapIds.has(listing.id) ? (locale === "de" ? "Offen für Wohnungstausch" : "Open to a home swap") : null);
    return <HomeRow key={listing.id} home={{ ...listing, tentativeDays: [] }} locale={locale}
      href={`/listing/${listing.id}?${params}`} footer={contactRow(listing.id)}
      match={<MatchSummary locale={locale} fit={listing.near ? fitPercent(listing.near) : budgetUnknown || confirmation.length || districtReason ? 99 : 100} unknown={budgetUnknown || confirmation.length > 0 || listing.neighbourhoodFit === "unknown"}
        reasons={reasons} label={label} />} />;
  };
  return (
    <>
    {sortControl}
    <Shell searchActions={
             <div className="mt-3 flex max-w-3xl flex-wrap items-start gap-x-4 gap-y-2">
               {ownSearches.length > 0 && (
                 <details className="min-w-0">
                   <summary className="btn btn-secondary min-h-11 cursor-pointer">Your searches</summary>
                   <ul className="mt-2 border-l border-line-strong pl-3">
                     {ownSearches.map((r) => (
                       <li key={r.id}>
                         <Link href={`/explore?${ownSearchQuery(r)}`} data-post-accent="search" aria-current={mine?.id === r.id ? "true" : undefined}
                               className="v6-link post-category-link inline-flex min-h-11 items-center gap-2 text-sm">
                           {r.city} · {formatRequestedPeriods(r)}
                           {mine?.id === r.id && <span className="text-ink-muted">(selected)</span>}
                         </Link>
                       </li>
                     ))}
                   </ul>
                 </details>
               )}
               {mine && requestPeriods(mine).length > 1 && (
                 <div className="flex flex-wrap gap-2" aria-label="Requested periods">
                   {requestPeriods(mine).filter(period => period.endDay > todayInBerlin()).map(period => (
                     <Link key={period.startDay} href={`/explore?${ownSearchQuery(mine, period)}`}
                       aria-current={stay.checkIn === period.startDay && stay.checkOut === period.endDay ? "true" : undefined}
                       className="btn btn-secondary">{formatRange(period.startDay, period.endDay)}</Link>
                   ))}
                 </div>
               )}
               {mine ? (
                 <Link href={`/requests/${mine.id}`} data-post-accent="search" className="v6-link post-category-link inline-flex min-h-11 items-center text-sm">View search post</Link>
               ) : exact.length > 0 && (
                 <PublishingQuickStart kind="search" prefill={prefill} className="btn btn-secondary">
                   {explorePublishingCopy[raw.lang === "de" ? "de" : "en"].search}
                 </PublishingQuickStart>
               )}
             </div>
           }>
      <div className="min-w-0">
        {mine && <p className="mb-3 text-sm text-ink-muted">{hasOverrides
          ? (locale === "de" ? "Treffer für deine aktuellen Filter" : "Matches for your current filters")
          : (locale === "de" ? "Treffer für deine gespeicherte Suche" : "Matches for your saved search")}</p>}
        <details className="mb-4 hidden lg:block">
          <summary className="v6-link min-h-11 cursor-pointer content-center">{locale === "de" ? "Auf der Karte ansehen" : "Show on map"}</summary>
          <div className="h-[min(60vh,32rem)]"><SearchResultsMap exact={exact} nearMisses={nearMisses} /></div>
        </details>
        {/* Phones: the map is a view you open from here, not a floating button. */}
        <MobileMapToggle exact={exact} nearMisses={nearMisses} />
        {bothWays.size > 0 && (
          <section className="mb-12">
            <SectionHead
              note="Their host is looking for a place where yours is, at the same time. You could swap: ask them first, nothing is agreed until you both say yes." />
            <ProgressiveList hideCounts grid>{[...twoWayExact, ...twoWayNear].map(listing => renderCard(listing))}</ProgressiveList>
          </section>
        )}

        <section aria-labelledby={exact.length === 0 ? "fits" : undefined}>
          <SectionHead id="fits" title={exact.length === 0
              ? "Nothing fits those dates exactly."
              : undefined}
            note={exact.length === 0
              ? nearMisses.length > 0 ? "But some come close: see below." : null
              : mine?.flexibleDuration ? `Available for a continuous stay within your dates. Desired stay: ${formatFlexibleDuration(mine.flexibleDuration, locale)}.`
              : `Free for all of ${formatRange(checkIn, checkOut)}, ${nights} ${nights === 1 ? "night" : "nights"}, based on the published dates.`} />
          {restExact.length > 0 && (
            <div className="mt-2">
              <ProgressiveList hideCounts grid>{restExact.map(listing => renderCard(listing))}</ProgressiveList>
            </div>
          )}
        </section>

        {unconfirmed.length > 0 && <section aria-labelledby="needs-confirmation" className="mt-8">
          <h2 id="needs-confirmation" className="text-[1.0625rem] font-medium">{locale === "de" ? "Noch zu klären" : "Needs confirmation"}</h2>
          <div className="mt-2"><ProgressiveList hideCounts grid>{unconfirmed.map(listing => renderCard(listing))}</ProgressiveList></div>
        </section>}
        {unknown.length > 0 && <section aria-labelledby="unknown-budget" className="mt-8">
          <h2 id="unknown-budget" className="text-[1.0625rem] font-medium">{locale === "de" ? "Budgetvergleich offen" : "Budget comparison unavailable"}</h2>
          <div className="mt-2"><ProgressiveList hideCounts grid>{unknown.map(listing => renderCard(listing, true))}</ProgressiveList></div>
        </section>}
        {restNear.length > 0 && (
          <section aria-labelledby="close" className="mt-8 border-t border-dashed border-line-strong pt-5">
            <h2 id="close" className="text-[1.0625rem] font-medium">Not quite, but close</h2>
            <p className="mt-1 max-w-prose text-sm text-ink-muted">
              Best fit first. Each one says what doesn&apos;t fit; dates and other details can sometimes be flexible, so it can be worth asking.
            </p>
            <div className="mt-2">
              <ProgressiveList hideCounts grid initial={6} step={6}>{restNear.map(listing => renderCard(listing))}</ProgressiveList>
            </div>
          </section>
        )}
        {exact.length === 0 && !mine && <PublishInvitation kind="search" prefill={prefill} locale={raw.lang === "de" ? "de" : "en"} />}
      </div>
    </Shell>
    {illustratedTail}
    </>
  );
}

function Shell({ children, searchActions }: { children: React.ReactNode; searchActions: React.ReactNode }) {
  return (
    <div className="pt-3 pb-10 lg:pb-6">
      {searchActions}
      <div className="mt-4 sm:mt-6">{children}</div>
    </div>
  );
}

function SectionHead({ id, title, note }: {
  id?: string; title?: string; note: string | null;
}) {
  return (
    <header>
      {title && <h2 id={id} className="v6-h2">{title}</h2>}
      {note && <p className={`text-sm text-ink-muted max-w-prose${title ? " mt-1.5" : ""}`}>{note}</p>}
    </header>
  );
}
