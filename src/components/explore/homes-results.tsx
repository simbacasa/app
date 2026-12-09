import { redirect } from "next/navigation";
import { Suspense } from "react";
import Link from "next/link";
import { runSearch, parseBbox, hostsForListings } from "@/lib/search";
import { currentUser, isMember } from "@/lib/session";
import { getRequestsBySeeker, isActiveRequest } from "@/lib/requests";
import { ownCoveringSearch } from "@/lib/people-search";
import { ownSearchQuery } from "@/lib/own-search";
import { fitPercent } from "@/lib/fit-meter";
import { searchPostHref } from "@/lib/post-prefill";
import { prefillGateHref } from "@/lib/member-gate";
import { approximatePin } from "@/lib/visibility";
import { searchSchema } from "@/lib/validation";
import { toDayNumber } from "@/lib/dates";
import { budgetPerNight, formatRate, isPricePeriod, nightsPerPeriod } from "@/lib/pricing";
import { currencyFor } from "@/lib/currency";
import { SearchSummary } from "@/components/search-summary";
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
export async function HomesResults({ raw }: { raw: Raw }) {

  const viewer = await currentUser().catch(() => null);
  const full = viewer !== null && isMember(viewer) && !viewer.isBanned;
  const swapOnly = full && raw.swap === "1";

  // A member with a search post up: homes ranked by fit with it, unless they
  // asked for the plain form ("Search something else").
  const ownSearches = viewer
    ? (await getRequestsBySeeker(viewer.id).catch(() => [])).filter((r) => isActiveRequest(r))
    : [];
  if (!raw.checkIn && !raw.checkOut && raw.sort !== "newest" && ownSearches.length > 0) {
    // The one just posted (or picked), else the first; a just-posted note comes along.
    const pick = ownSearches.find((r) => String(r.id) === raw.mine) ?? ownSearches[0];
    const q = ownSearchQuery(pick);
    if (typeof raw.posted === "string") q.set("posted", raw.posted);
    redirect(`/explore?${q}`);
  }
  const mine = ownSearches.find((r) => String(r.id) === raw.mine) ?? null;
  // No dates yet: Explore shows the board.
  if (!raw.checkIn && !raw.checkOut) return null;
  const parsed = searchSchema.safeParse({
    checkIn: raw.checkIn, checkOut: raw.checkOut, guests: raw.guests,
    // A budget is in the searched city's currency, so it needs a city.
    maxPrice: raw.city ? raw.maxPrice ?? null : null, roomType: raw.roomType ?? null,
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
  const results = await runSearch({
    checkIn: toDayNumber(q.checkIn),
    checkOut: toDayNumber(q.checkOut),
    guests: q.guests,
    maxPricePerNightCents: q.maxPrice === null ? null : budgetPerNight(q.maxPrice * 100, budgetUnit, stay),
    budgetPeriod: budgetUnit,
    budgetPeriodNights: nightsPerPeriod(budgetUnit, stay),
    roomType: q.roomType,
    flintaOnly: q.flintaOnly,
    anmeldung: q.anmeldung,
    pets: q.pets,
    bbox: parseBbox(q.bbox),
    near: null,
    swapOnly,
  });

  // Post this search: the form filled in (sign-in first for visitors), unless
  // the member already has a search post up for this city and these dates.
  const lat = Number(raw.lat), lng = Number(raw.lng);
  const own = viewer
    ? ownCoveringSearch(ownSearches, {
        city: typeof raw.city === "string" ? raw.city : null,
        near: raw.lat && raw.lng && Number.isFinite(lat) && Number.isFinite(lng) ? { lat, lng } : null,
        checkIn: stay.checkIn, checkOut: stay.checkOut,
      })
    : null;
  const postSearch = { href: viewer ? searchPostHref(raw) : prefillGateHref("search", raw), ownId: own?.id ?? null };

  // Without an approved account: the area and a rough pin, not the address.
  const { checkIn, checkOut } = results;
  const exact = results.exact.map(approximatePin);
  const nearMisses = results.nearMisses.map(approximatePin);
  const nothing = exact.length === 0 && nearMisses.length === 0;
  // Who's hosting is members-only, like on the listing page.
  const hosts = await hostsForListings([...exact, ...nearMisses].map((l) => l.id)).catch(() => new Map());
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
  restNear.sort((a, b) => fitPercent(b.near) - fitPercent(a.near));

  return (
    <Shell canFilterSwaps={full} checkIn={checkIn} checkOut={checkOut} guests={q.guests} place={typeof raw.city === "string" ? raw.city : null}
           budget={q.maxPrice !== null ? formatRate(q.maxPrice * 100, budgetUnit, currencyFor(typeof raw.country === "string" ? raw.country : null)) : null}
           roomType={q.roomType}>
      <div className="grid lg:grid-cols-[minmax(0,1fr)_minmax(0,420px)] gap-6">
        <div className="min-w-0">
          {/* Phones: the map is a view you open from here, not a floating button. */}
          <MobileMapToggle exact={exact} nearMisses={nearMisses} />
          {mine && (
            <div className="mb-6 border-y border-dashed border-line-strong py-3 text-sm">
              <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
                <span className="text-ink">Sorted by fit with your search: <strong className="font-medium">{mine.city}, {formatRange(mine.checkIn, mine.checkOut)}</strong></span>
                <Link href="/explore?sort=newest" className="v6-link ml-auto">Search something else</Link>
              </div>
              {ownSearches.length > 1 && (
                <details className="mt-1">
                  <summary className="v6-link inline-flex min-h-9 cursor-pointer items-center">Another of your searches</summary>
                  <ul className="mt-1 space-y-1">
                    {ownSearches.filter((r) => r.id !== mine.id).map((r) => (
                      <li key={r.id}><Link href={`/explore?${ownSearchQuery(r)}`} className="v6-link">{r.city}, {formatRange(r.checkIn, r.checkOut)}</Link></li>
                    ))}
                  </ul>
                </details>
              )}
            </div>
          )}
          {nothing ? (
            <EmptyState swapOnly={swapOnly} postSearch={postSearch} />
          ) : (
            <>
              {bothWays.size > 0 && (
                <section aria-labelledby="both-ways" className="mb-12">
                  <SectionHead id="both-ways" title={`${bothWays.size === 1 ? "One home fits" : `${bothWays.size} homes fit`} both ways.`}
                    note="Their host is looking for a place where yours is, at the same time. You could swap: ask them first, nothing is agreed until you both say yes." />
                  <div className="mt-2">
                    {twoWayExact.map((l) => (
                      <ListingCard key={l.id} listing={l} searchUrl={searchUrl} checkIn={checkIn} checkOut={checkOut}
                                   host={hosts.get(l.id) ?? null} swap={swapIds.has(l.id)} bothWays={bothWays.get(l.id)} />
                    ))}
                    {twoWayNear.map((l) => (
                      <NearMissCard key={l.id} listing={l} searchUrl={searchUrl} checkIn={checkIn} checkOut={checkOut}
                                    host={hosts.get(l.id) ?? null} swap={swapIds.has(l.id)} bothWays={bothWays.get(l.id)} />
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
                        <ListingCard key={l.id} listing={l} searchUrl={searchUrl} checkIn={checkIn} checkOut={checkOut}
                                     host={hosts.get(l.id) ?? null} swap={swapIds.has(l.id)} />
                      ))}
                    </ProgressiveList>
                  </div>
                )}
                <PostSearchStrip {...postSearch} />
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
                        <NearMissCard key={l.id} listing={l} searchUrl={searchUrl} checkIn={checkIn} checkOut={checkOut}
                                      host={hosts.get(l.id) ?? null} swap={swapIds.has(l.id)} />
                      ))}
                    </ProgressiveList>
                  </div>
                </section>
              )}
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
  );
}

function Shell({
  children, checkIn, checkOut, guests, place, canFilterSwaps, budget, roomType,
}: {
  children: React.ReactNode; checkIn: number; checkOut: number; guests: number; place: string | null; canFilterSwaps: boolean;
  budget: string | null; roomType: "whole_flat" | "shared" | null;
}) {
  return (
    <div className="pt-5 pb-10 lg:pb-6">
      <Suspense fallback={<div className="card h-16 lg:h-32 animate-pulse" />}>
        <SearchSummary checkIn={checkIn} checkOut={checkOut} guests={guests} place={place} canFilterSwaps={canFilterSwaps}
                       budget={budget} type={roomType === "whole_flat" ? "Whole flat" : roomType === "shared" ? "Room in a shared flat" : null} />
      </Suspense>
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

/** A calm line after the exact matches: turn this search into a post hosts can find. */
function PostSearchStrip({ href, ownId }: { href: string; ownId: number | null }) {
  return (
    <div className="mt-8 flex flex-wrap items-center justify-between gap-x-5 gap-y-3 border-y border-dashed border-line-strong py-4">
      {ownId !== null ? (
        <>
          <p className="text-[0.9375rem] text-ink">You have a search post up for these dates.</p>
          <Link href={`/requests/${ownId}`} className="v6-link inline-flex min-h-11 items-center">View</Link>
        </>
      ) : (
        <>
          <p className="text-[0.9375rem] text-ink">Not found yet? Post this search so hosts can find you.</p>
          <Link href={href} className="btn btn-secondary">Post this search</Link>
        </>
      )}
    </div>
  );
}

function EmptyState({ swapOnly, postSearch }: { swapOnly: boolean; postSearch: { href: string; ownId: number | null } }) {
  return (
    <div className="max-w-lg py-6">
      <p className="v6-h2">{swapOnly ? "No swap offers fit this search." : "Nothing here just yet."}</p>
      <p className="mt-2 text-[0.9375rem] leading-relaxed text-ink-muted">
        {swapOnly ? "Adjust your dates or turn off Swap possible to see more homes." :
          "Try widening the dates or raising the budget."}
      </p>
      {!swapOnly && <PostSearchStrip {...postSearch} />}
      <Link href="/explore?sort=newest" className="v6-link mt-3 inline-flex min-h-11 items-center">Search something else</Link>
    </div>
  );
}
