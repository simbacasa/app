import { Suspense } from "react";
import Link from "next/link";
import { runSearch, parseBbox, hostsForListings } from "@/lib/search";
import { currentUser, isMember } from "@/lib/session";
import { basicsOnly } from "@/lib/visibility";
import { searchSchema } from "@/lib/validation";
import { toDayNumber } from "@/lib/dates";
import { SearchSummary } from "@/components/search-summary";
import { ListingCard, NearMissCard } from "@/components/listing-card";
import { SearchResultsMap } from "@/components/search-results-map";
import { MobileMapToggle } from "@/components/mobile-map-toggle";
import { PixelLion } from "@/components/brand/pixel-lion";
import { ProgressiveList } from "@/components/progressive-list";
import { formatRange } from "@/lib/dates";

export const dynamic = "force-dynamic";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default async function SearchPage({ searchParams }: { searchParams: SearchParams }) {
  const raw = await searchParams;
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

  return (
    <Shell checkIn={checkIn} checkOut={checkOut} guests={q.guests} place={typeof raw.city === "string" ? raw.city : null}>
      <div className="grid lg:grid-cols-[minmax(0,1fr)_minmax(0,420px)] gap-6">
        <div className="min-w-0">
          {nothing ? (
            <EmptyState />
          ) : (
            <>
              <section aria-labelledby="fits">
                <SectionHead id="fits" kicker="Exact matches"
                  title={exact.length === 0
                    ? "Nothing fits those dates exactly."
                    : `${exact.length} ${exact.length === 1 ? "home fits" : "homes fit"} your dates.`}
                  note={exact.length === 0
                    ? nearMisses.length > 0 ? "But some come close: see below." : null
                    : `Free for all of ${formatRange(checkIn, checkOut)}, ${nights} ${nights === 1 ? "night" : "nights"}, as the hosts posted them.`} />
                {exact.length > 0 && (
                  <div className="mt-4">
                    <ProgressiveList noun="homes">
                      {exact.map((l) => (
                        <ListingCard key={l.id} listing={l} checkIn={checkIn} checkOut={checkOut}
                                     host={hosts.get(l.id) ?? null} />
                      ))}
                    </ProgressiveList>
                  </div>
                )}
              </section>

              {nearMisses.length > 0 && (
                <section aria-labelledby="close" className="mt-12 pt-8 border-t border-dashed border-line">
                  <SectionHead id="close" kicker="Near matches" tone="near"
                    title="Not quite, but close."
                    note="These don't fit your dates as posted, and each card says exactly why. Hosts here are sometimes flexible, so it can be worth asking. Nothing here is promised." />
                  <div className="mt-4">
                    <ProgressiveList initial={5} step={5} noun="near matches">
                      {nearMisses.map((l) => (
                        <NearMissCard key={l.id} listing={l} checkIn={checkIn} checkOut={checkOut}
                                      host={hosts.get(l.id) ?? null} />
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
      <p className={`font-retro text-[1.0625rem] leading-none tracking-[0.08em] uppercase ${
        tone === "fits" ? "text-petrol" : "text-flexible"}`}>
        {kicker}
      </p>
      <h2 id={id} className="v3-title mt-1.5 text-[1.625rem] sm:text-[1.875rem]">{title}</h2>
      {note && <p className="mt-1.5 text-sm text-ink-muted max-w-prose">{note}</p>}
    </header>
  );
}

function EmptyState() {
  return (
    <div className="card px-6 py-12 text-center">
      <PixelLion size={54} className="mx-auto text-petrol/80" />
      <p className="v3-title mt-5 text-[1.75rem]">Nothing here just yet.</p>
      <p className="mt-2 text-sm text-ink-muted max-w-sm mx-auto">
        Try widening the dates or raising the budget. Or post a home search:
        it keeps your dates and budget, and shows the homes that match.
      </p>
      <div className="mt-6 btn-row max-w-sm mx-auto">
        <Link href="/requests/new" className="btn btn-primary">Introduce yourself</Link>
        <Link href="/" className="btn btn-secondary">Start over</Link>
      </div>
    </div>
  );
}
