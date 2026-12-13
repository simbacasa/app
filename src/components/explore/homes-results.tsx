import { currencyFor } from "@/lib/currency";
import { formatRequestedPeriods, requestPeriods } from "@/lib/request-periods";
import { PreviewContactRow } from "@/components/member-contact-row";
import { explorePublishingCopy } from "@/lib/explore-copy";
import { PublishInvitation } from "@/components/explore/publish-invitation";
import { noticeboardScope } from "@/lib/noticeboard-search";
import { PublishingQuickStart } from "@/components/publishing-quick-start";
import { redirect } from "next/navigation";
import Link from "next/link";
import { runSearch, parseBbox, hostsForListings } from "@/lib/search";
import { currentUser, isMember } from "@/lib/session";
import { getRequestsBySeeker, isActiveRequest } from "@/lib/requests";
import { ownSearchQuery } from "@/lib/own-search";
import { fitPercent } from "@/lib/fit-meter";
import { postPrefillQuery } from "@/lib/post-prefill";
import { approximatePin } from "@/lib/visibility";
import { searchSchema } from "@/lib/validation";
import { toDayNumber, todayInBerlin } from "@/lib/dates";
import { budgetPerNight, isPricePeriod, nightsPerPeriod } from "@/lib/pricing";
import { readHomePreferences, readHomeTypes } from "@/lib/explore-filters";
import { RetroError } from "@/components/v6/retro-error";
import { ListingCard, NearMissCard } from "@/components/listing-card";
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
export async function HomesResults({ raw, renderCount }: { raw: Raw; renderCount?: (count: number) => React.ReactNode }) {

  const viewer = await currentUser().catch(() => null);
  const full = viewer !== null && isMember(viewer) && !viewer.isBanned;
  const swapOnly = full && raw.swap === "1";

  // A member with a search post up: homes ranked by fit with it, unless they
  // asked for the plain form ("Search something else").
  const ownSearches = viewer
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
  // No dates yet: Explore shows the board.
  if (!raw.checkIn && !raw.checkOut) return null;
  const scope = noticeboardScope(raw);
  const prefill = postPrefillQuery({ ...raw, city: raw.city ?? (scope.city || undefined) });
  const parsed = searchSchema.safeParse({
    checkIn: raw.checkIn, checkOut: raw.checkOut, guests: raw.guests,
    // A budget is in the searched city's currency, so it needs a city.
    maxPrice: raw.city || scope.city ? raw.maxPrice ?? null : null,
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
  const country = scope.country || (typeof raw.country === "string" ? raw.country : null);
  const totalBudgetCents = raw.budgetUnit === "total" ? budgetCents ?? undefined : undefined;
  const results = await runSearch({
    checkIn: toDayNumber(q.checkIn),
    checkOut: toDayNumber(q.checkOut),
    guests: q.guests,
    maxPricePerNightCents: totalBudgetCents !== undefined || budgetCents === null ? null : budgetPerNight(budgetCents, budgetUnit, stay),
    budgetCurrency: budgetCents !== null && country ? currencyFor(country) : undefined,
    totalBudgetCents,
    budgetPeriod: totalBudgetCents === undefined ? budgetUnit : undefined,
    budgetPeriodNights: totalBudgetCents === undefined ? nightsPerPeriod(budgetUnit, stay) : undefined,
    roomType: null,
    roomTypes: readHomeTypes(typeof raw.roomType === "string" ? raw.roomType : null),
    preferences: readHomePreferences(raw),
    flintaOnly: q.flintaOnly,
    anmeldung: q.anmeldung,
    pets: q.pets,
    bbox: parseBbox(q.bbox),
    scope,
    near: null,
    swapOnly,
    includeGallery: Boolean(viewer && !viewer.isBanned),
  });


  // Without an approved account: the area and a rough pin, not the address.
  const { checkIn, checkOut } = results;
  const exact = results.exact.map(approximatePin);
  if (raw.sort === "newest") exact.sort((a, b) => b.createdAt - a.createdAt || b.id - a.id);
  const nearMisses = results.nearMisses.map(approximatePin);
  if (raw.sort === "newest") nearMisses.sort((a, b) => b.createdAt - a.createdAt || b.id - a.id);
  const nothing = exact.length === 0 && nearMisses.length === 0;
  // Who's hosting is members-only, like on the listing page.
  const hosts = await hostsForListings([...exact, ...nearMisses].map((l) => l.id)).catch(() => new Map());
  const contactRow = (id: number) => (
    <PreviewContactRow kind="offer" listingId={id} member={hosts.get(id)} viewer={viewer} locale={raw.lang === "de" ? "de" : "en"} />
  );
  const nights = checkOut - checkIn;

  // LOCAL DRAFT, swaps: members only, like host identity.
  const resultIds = [...exact, ...nearMisses].map((l) => l.id);
  const swapIds = swapOnly ? new Set(resultIds)
    : await swapListingIds(resultIds).catch(() => new Set<number>());
  const offers = full && viewer ? await swapOffersOf(viewer.id).catch(() => []) : [];
  const bothWays = new Map(
    (offers.length > 0 && viewer
      ? findBothWays(offers, await hostSearchesFor(resultIds, viewer.id).catch(() => []), { checkIn, checkOut })
      : []).map((b) => [b.listingId, b.reason]));
  const returnParams = new URLSearchParams();
  for (const [key, value] of Object.entries(raw)) {
    if (typeof value === "string") returnParams.set(key, value);
  }
  const searchUrl = `/search?${returnParams}`;
  const twoWayExact = exact.filter((l) => bothWays.has(l.id));
  const twoWayNear = nearMisses.filter((l) => bothWays.has(l.id));
  const restExact = exact.filter((l) => !bothWays.has(l.id));
  const restNear = nearMisses.filter((l) => !bothWays.has(l.id));
  // One list by fit: the exact matches (100%), then the close ones, best first.
  if (raw.sort !== "newest") restNear.sort((a, b) => fitPercent(b.near) - fitPercent(a.near));

  const place = typeof raw.city === "string" ? raw.city : scope.area || scope.city;
  const copy = explorePublishingCopy[raw.lang === "de" ? "de" : "en"];
  return (
    <>
    {renderCount?.(exact.length + nearMisses.length)}
    <Shell searchActions={
             <div className="mt-3 flex max-w-3xl flex-wrap items-start gap-x-4 gap-y-2">
               {ownSearches.length > 0 && (
                 <details className="min-w-0">
                   <summary className="btn btn-secondary min-h-11 cursor-pointer">Your searches</summary>
                   <ul className="mt-2 border-l border-line-strong pl-3">
                     {ownSearches.map((r) => (
                       <li key={r.id}>
                         <Link href={`/explore?${ownSearchQuery(r)}`} aria-current={mine?.id === r.id ? "true" : undefined}
                               className="v6-link inline-flex min-h-11 items-center gap-2 text-sm">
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
                 <Link href={`/requests/${mine.id}`} className="v6-link inline-flex min-h-11 items-center text-sm">View search post</Link>
               ) : exact.length > 0 && (
                 <PublishingQuickStart kind="search" prefill={prefill} className="btn btn-secondary">
                   {explorePublishingCopy[raw.lang === "de" ? "de" : "en"].search}
                 </PublishingQuickStart>
               )}
             </div>
           }>
      <div className="grid lg:grid-cols-[minmax(0,1fr)_minmax(0,420px)] gap-6">
        <div className="min-w-0">
          {/* Phones: the map is a view you open from here, not a floating button. */}
          <MobileMapToggle exact={exact} nearMisses={nearMisses} />
          {nothing ? (
            <>
              <EmptyState swapOnly={swapOnly} title={place ? copy.noMatches("homes", place) : undefined} />
              {!mine && <PublishInvitation kind="search" prefill={prefill} locale={raw.lang === "de" ? "de" : "en"} />}
            </>
          ) : (
            <>
              {bothWays.size > 0 && (
                <section aria-labelledby="both-ways" className="mb-12">
                  <SectionHead id="both-ways" title={`${bothWays.size === 1 ? "One home fits" : `${bothWays.size} homes fit`} both ways.`}
                    note="Their host is looking for a place where yours is, at the same time. You could swap: ask them first, nothing is agreed until you both say yes." />
                  <div className="mt-2">
                    {twoWayExact.map((l) => (
                      <ListingCard pinned key={l.id} listing={l} searchUrl={searchUrl} locale={raw.lang === "de" ? "de" : "en"} checkIn={checkIn} checkOut={checkOut}
                                   footer={contactRow(l.id)} swap={swapIds.has(l.id)} bothWays={bothWays.get(l.id)} />
                    ))}
                    {twoWayNear.map((l) => (
                      <NearMissCard pinned key={l.id} listing={l} searchUrl={searchUrl} locale={raw.lang === "de" ? "de" : "en"} checkIn={checkIn} checkOut={checkOut}
                                    footer={contactRow(l.id)} swap={swapIds.has(l.id)} bothWays={bothWays.get(l.id)} />
                    ))}
                  </div>
                </section>
              )}

              <section aria-labelledby="fits">
                <SectionHead id="fits" title={exact.length === 0
                    ? "Nothing fits those dates exactly."
                    : `${exact.length} ${exact.length === 1 ? "home fits" : "homes fit"} your dates.`}
                  note={exact.length === 0
                    ? nearMisses.length > 0 ? "But some come close: see below." : null
                    : `Free for all of ${formatRange(checkIn, checkOut)}, ${nights} ${nights === 1 ? "night" : "nights"}, as the hosts posted them.`} />
                {restExact.length > 0 && (
                  <div className="mt-2">
                    <ProgressiveList noun="homes">
                      {restExact.map((l) => (
                        <ListingCard pinned key={l.id} listing={l} searchUrl={searchUrl} locale={raw.lang === "de" ? "de" : "en"} checkIn={checkIn} checkOut={checkOut}
                                     footer={contactRow(l.id)} swap={swapIds.has(l.id)} />
                      ))}
                    </ProgressiveList>
                  </div>
                )}
              </section>

              {restNear.length > 0 && (
                <section aria-labelledby="close" className="mt-8 border-t border-dashed border-line-strong pt-5">
                  <h2 id="close" className="text-[1.0625rem] font-medium">Not quite, but close</h2>
                  <p className="mt-1 max-w-prose text-sm text-ink-muted">
                    Best fit first. Each one says what doesn&apos;t fit; hosts are sometimes flexible, so it can be worth asking.
                  </p>
                  <div className="mt-2">
                    <ProgressiveList initial={5} step={5} noun="near matches">
                      {restNear.map((l) => (
                        <NearMissCard pinned key={l.id} listing={l} searchUrl={searchUrl} locale={raw.lang === "de" ? "de" : "en"} checkIn={checkIn} checkOut={checkOut}
                                      footer={contactRow(l.id)} swap={swapIds.has(l.id)} />
                      ))}
                    </ProgressiveList>
                  </div>
                </section>
              )}
              {exact.length === 0 && !mine && <PublishInvitation kind="search" prefill={prefill} locale={raw.lang === "de" ? "de" : "en"} />}
            </>
          )}
        </div>

        <div className="hidden lg:block">
          <div className="sticky top-4 h-[calc(100vh-8rem)]">
            <SearchResultsMap exact={exact} nearMisses={nearMisses} />
          </div>
        </div>
      </div>
    </Shell>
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
  id: string; title: string; note: string | null;
}) {
  return (
    <header>
      <h2 id={id} className="v6-h2">{title}</h2>
      {note && <p className="mt-1.5 text-sm text-ink-muted max-w-prose">{note}</p>}
    </header>
  );
}

function EmptyState({ swapOnly, title }: { swapOnly: boolean; title?: string }) {
  return (
    <div className="max-w-lg py-6">
      <p className="v6-h2">{swapOnly ? "No swap offers fit this search." : title ?? "Nothing here just yet."}</p>
      <p className="mt-2 text-[0.9375rem] leading-relaxed text-ink-muted">
        {swapOnly ? "Adjust your dates or turn off Swap possible to see more homes." :
          "Try widening the dates or raising the budget."}
      </p>
      <Link href="/explore?sort=newest" className="v6-link mt-3 inline-flex min-h-11 items-center">Search something else</Link>
    </div>
  );
}
