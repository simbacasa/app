import { Suspense } from "react";
import Link from "next/link";
import { runSearch, parseBbox, hostsForListings } from "@/lib/search";
import { currentUser, isMember } from "@/lib/session";
import { basicsOnly } from "@/lib/visibility";
import { searchSchema } from "@/lib/validation";
import { toDayNumber } from "@/lib/dates";
import { SearchSummary } from "@/components/search-summary";
import { SearchForm } from "@/components/search-form";
import { ListingCard, NearMissCard } from "@/components/listing-card";
import { SearchResultsMap } from "@/components/search-results-map";
import { MobileMapToggle } from "@/components/mobile-map-toggle";
import { ProgressiveList } from "@/components/progressive-list";
import { formatRange } from "@/lib/dates";
import { swapListingIds, swapOffersOf, hostSearchesFor, findBothWays } from "@/lib/swap";

export const dynamic = "force-dynamic";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default async function SearchPage({ searchParams }: { searchParams: SearchParams }) {
  const raw = await searchParams;

  // Explore with no dates yet: the form, on its own page.
  if (!raw.checkIn && !raw.checkOut) return <Explore />;
  const parsed = searchSchema.safeParse({
    checkIn: raw.checkIn, checkOut: raw.checkOut, guests: raw.guests,
    // A budget is in the searched city's currency, so it needs a city.
    maxPrice: raw.city ? raw.maxPrice ?? null : null, roomType: raw.roomType ?? null,
    flintaOnly: raw.flintaOnly === "1",
    anmeldung: raw.anmeldung === "1", pets: raw.pets === "1",
    bbox: raw.bbox ?? null,
  });

  if (!parsed.success) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-6">
        <p className="text-ink-soft">
          {parsed.error.issues[0]?.message ?? "Those dates don't look right."}
        </p>
      </div>
    );
  }

  const q = parsed.data;
  const results = await runSearch({
    checkIn: toDayNumber(q.checkIn),
    checkOut: toDayNumber(q.checkOut),
    guests: q.guests,
    maxPricePerNightCents: q.maxPrice === null ? null : q.maxPrice * 100,
    roomType: q.roomType,
    flintaOnly: q.flintaOnly,
    anmeldung: q.anmeldung,
    pets: q.pets,
    bbox: parseBbox(q.bbox),
    near: null,
  });

  // Without an approved account: the area and a rough pin, not the address.
  const viewer = await currentUser().catch(() => null);
  const full = viewer !== null && isMember(viewer) && !viewer.isBanned;
  const { checkIn, checkOut } = results;
  const exact = full ? results.exact : results.exact.map(basicsOnly);
  const nearMisses = full ? results.nearMisses : results.nearMisses.map(basicsOnly);
  const nothing = exact.length === 0 && nearMisses.length === 0;
  // Who's hosting is members-only, like on the listing page.
  const hosts = full
    ? await hostsForListings([...exact, ...nearMisses].map((l) => l.id)).catch(() => new Map())
    : new Map();
  const nights = checkOut - checkIn;

  // LOCAL DRAFT, swaps: members only, like host identity.
  const resultIds = [...exact, ...nearMisses].map((l) => l.id);
  const swapIds = full ? await swapListingIds(resultIds).catch(() => new Set<number>()) : new Set<number>();
  const offers = full && viewer ? await swapOffersOf(viewer.id).catch(() => []) : [];
  const bothWays = new Map(
    (offers.length > 0 && viewer
      ? findBothWays(offers, await hostSearchesFor(resultIds, viewer.id).catch(() => []), { checkIn, checkOut })
      : []).map((b) => [b.listingId, b.reason]));
  const twoWayExact = exact.filter((l) => bothWays.has(l.id));
  const twoWayNear = nearMisses.filter((l) => bothWays.has(l.id));
  const restExact = exact.filter((l) => !bothWays.has(l.id));
  const restNear = nearMisses.filter((l) => !bothWays.has(l.id));

  return (
    <Shell checkIn={checkIn} checkOut={checkOut} guests={q.guests} place={typeof raw.city === "string" ? raw.city : null}>
      <div className="grid lg:grid-cols-[minmax(0,1fr)_minmax(0,420px)] gap-6">
        <div className="min-w-0">
          {nothing ? (
            <EmptyState />
          ) : (
            <>
              {bothWays.size > 0 && (
                <section aria-labelledby="both-ways" className="mb-12">
                  <SectionHead id="both-ways" kicker="Swap"
                    title={`${bothWays.size === 1 ? "One home fits" : `${bothWays.size} homes fit`} both ways.`}
                    note="Their host is looking for a place where yours is, at the same time. You could swap: ask them first, nothing is agreed until you both say yes." />
                  <div className="mt-2">
                    {twoWayExact.map((l) => (
                      <ListingCard key={l.id} listing={l} checkIn={checkIn} checkOut={checkOut}
                                   host={hosts.get(l.id) ?? null} swap={swapIds.has(l.id)} bothWays={bothWays.get(l.id)} />
                    ))}
                    {twoWayNear.map((l) => (
                      <NearMissCard key={l.id} listing={l} checkIn={checkIn} checkOut={checkOut}
                                    host={hosts.get(l.id) ?? null} swap={swapIds.has(l.id)} bothWays={bothWays.get(l.id)} />
                    ))}
                  </div>
                </section>
              )}

              <section aria-labelledby="fits">
                <SectionHead id="fits" kicker="Exact matches"
                  title={exact.length === 0
                    ? "Nothing fits those dates exactly."
                    : `${exact.length} ${exact.length === 1 ? "home fits" : "homes fit"} your dates.`}
                  note={exact.length === 0
                    ? nearMisses.length > 0 ? "But some come close: see below." : null
                    : `Free for all of ${formatRange(checkIn, checkOut)}, ${nights} ${nights === 1 ? "night" : "nights"}, as the hosts posted them.`} />
                {restExact.length > 0 && (
                  <div className="mt-2">
                    <ProgressiveList noun="homes">
                      {restExact.map((l) => (
                        <ListingCard key={l.id} listing={l} checkIn={checkIn} checkOut={checkOut}
                                     host={hosts.get(l.id) ?? null} swap={swapIds.has(l.id)} />
                      ))}
                    </ProgressiveList>
                  </div>
                )}
              </section>

              {restNear.length > 0 && (
                <section aria-labelledby="close" className="mt-12">
                  <SectionHead id="close" kicker="Near matches" tone="near"
                    title="Not quite, but close."
                    note="These don't fit your dates as posted, and each card says exactly why. Hosts here are sometimes flexible, so it can be worth asking. Nothing here is promised." />
                  <div className="mt-2">
                    <ProgressiveList initial={5} step={5} noun="near matches">
                      {restNear.map((l) => (
                        <NearMissCard key={l.id} listing={l} checkIn={checkIn} checkOut={checkOut}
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

      <MobileMapToggle exact={exact} nearMisses={nearMisses} />
    </Shell>
  );
}

function Shell({
  children, checkIn, checkOut, guests, place,
}: {
  children: React.ReactNode; checkIn: number; checkOut: number; guests: number; place: string | null;
}) {
  return (
    // Bottom padding on mobile so the floating Map pill never covers the last card.
    <div className="mx-auto max-w-6xl px-4 py-4 sm:py-6 pb-24 lg:pb-6">
      <Suspense fallback={<div className="card h-16 lg:h-32 animate-pulse" />}>
        <SearchSummary checkIn={checkIn} checkOut={checkOut} guests={guests} place={place} />
      </Suspense>
      <div className="mt-4 sm:mt-6">{children}</div>
    </div>
  );
}

function SectionHead({ id, kicker, title, note, tone = "fits" }: {
  id: string; kicker: string; title: string; note: string | null; tone?: "fits" | "near";
}) {
  return (
    <header>
      <p className={`v6-edition ${tone === "near" ? "!text-flexible" : ""}`}>{kicker}</p>
      <h2 id={id} className="v6-h2 mt-2">{title}</h2>
      {note && <p className="mt-1.5 text-sm text-ink-muted max-w-prose">{note}</p>}
    </header>
  );
}

/** Explore before any dates: the search form, with room to breathe. */
function Explore() {
  return (
    <div className="mx-auto max-w-2xl px-5 pt-6 pb-10 lg:pt-14">
      <p className="v6-edition">Explore</p>
      <h1 className="v6-h1 mt-2">Find a home.</h1>
      <p className="mt-2 max-w-md text-[0.9375rem] text-ink-muted">
        Tell us the dates you actually need. We&apos;ll show what fits, and then
        what nearly fits, with the reason.
      </p>
      <div className="mt-6 -mx-4">
        <Suspense fallback={<div className="h-64 animate-pulse bg-[#EEE9DF]" />}>
          <SearchForm />
        </Suspense>
      </div>
      <p className="mt-4 text-sm text-ink-muted">
        Rather keep a search running?{" "}
        <Link href="/requests/new" className="v6-link">Post a home search</Link>
      </p>
    </div>
  );
}

function EmptyState() {
  return (
    <div className="max-w-lg py-6">
      <p className="v6-edition">No matches</p>
      <p className="v6-h2 mt-2">Nothing here just yet.</p>
      <p className="mt-2 text-[0.9375rem] leading-relaxed text-ink-muted">
        Nothing fits or nearly fits those dates. Try widening the dates or
        raising the budget. Or post a home search: it keeps your dates and
        budget, and shows you the homes that match as they come in.
      </p>
      <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2">
        <Link href="/requests/new" className="btn btn-primary">Post a home search</Link>
        <Link href="/search" className="v6-link inline-flex min-h-11 items-center">Change the search</Link>
      </div>
    </div>
  );
}
