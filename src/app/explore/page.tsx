import { requireMarketplaceAdmission } from "@/lib/access";
import { notFound, redirect } from "next/navigation";
import { exploreHref } from "@/lib/explore-href";
import { ExploreDateFilter } from "@/components/explore/date-filter";
import { matchesHomePreferences, readHomePreferences, readHomeTypes } from "@/lib/explore-filters";
import { quotedRates, isPricePeriod } from "@/lib/pricing";
import { fromDayNumber, toDayNumber } from "@/lib/dates";
import { swapListingIds } from "@/lib/swap";
import { areasFor } from "@/lib/areas";
import { PreviewContactRow } from "@/components/member-contact-row";
import { hostsForListings } from "@/lib/search";
import { noticeboardNeighbourhood, noticeboardScope } from "@/lib/noticeboard-search";
import { postPrefillQuery } from "@/lib/post-prefill";
import { PublishingQuickStart } from "@/components/publishing-quick-start";
import { and, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { housingRequests, listings } from "@/db/schema";
import Link from "next/link";
import { Suspense } from "react";
import { currentUser, isMember } from "@/lib/session";
import { BackLink } from "@/components/v6/back-link";
import { HomeRow } from "@/components/v6/home-row";
import { PersonRow } from "@/components/v6/person-row";
import { FitMeter } from "@/components/listing-card";
import { LocationFilter } from "@/components/explore/location-filter";
import { Moment } from "@/components/v6/moment";
import { WindowTitleBar } from "@/components/v6/window-title-bar";
import { DetailedSearch } from "@/components/explore/detailed-search";
import { HomesResults } from "@/components/explore/homes-results";
import { PeopleResults } from "@/components/explore/people-results";
import { exploreHomes, type ExploreHome } from "@/lib/explore";
import { countryName, inPicked, readPicked } from "@/lib/explore-locations";
import { getRequestsBySeeker, isActiveRequest, listMemberSearches } from "@/lib/requests";
import { getListingsByHost } from "@/lib/listings";
import { bestHomeFit, bestPersonFit } from "@/lib/detail-fit";
import { criteriaForListing } from "@/lib/people-search";
import { explorePublishingCopy } from "@/lib/explore-copy";

export const metadata = { title: "Explore · SimbaCasa" };
export const dynamic = "force-dynamic";

const PAGE = 12;
type Raw = Record<string, string | string[] | undefined>;

/**
 * Explore is browsing, not searching: what members have posted, newest
 * first, homes or people looking, narrowed only by where. Searching with
 * dates and budget stays one tap away. Browsing requires a session. Names and
 * contact follow the member access rules.
 */
export default async function ExplorePage({ searchParams }: { searchParams: Promise<Raw> }) {
  const raw = await searchParams;
  const tab: "homes" | "people" = raw.tab === "people" ? "people" : "homes";
  const locale = raw.lang === "de" ? "de" : "en";
  const copy = explorePublishingCopy[locale];
  const shown = Math.min(240, Math.max(PAGE, Number(raw.n) || PAGE));
  const byFit = raw.sort === "fit"; // ?sort=newest|fit, newest by default
  const viewer = await currentUser().catch(() => null);
  if (!viewer) redirect(`/sign-in?${new URLSearchParams({ next: exploreHref(tab, raw) })}`);
  if (viewer.isBanned) notFound();
  requireMarketplaceAdmission(viewer, exploreHref(tab, raw));
  const canFilterSwaps = Boolean(viewer && isMember(viewer) && !viewer.isBanned);
  const scalar = (key: string) => typeof raw[key] === "string" ? raw[key] as string : undefined;
  const roomTypes = readHomeTypes(scalar("roomType"));
  const preferences = readHomePreferences(raw);
  const budgetUnit = scalar("budgetUnit");
  const price = Number(scalar("maxPrice"));
  const guests = Number(scalar("guests"));
  const date = (key: string) => {
    try { return fromDayNumber(toDayNumber(scalar(key) ?? "")); } catch { return ""; }
  };
  const dateStart = date("checkIn");
  const dateEnd = date("checkOut");
  const dateSelected = Boolean(dateStart && dateEnd && dateStart < dateEnd);
  let launchPost = false;
  if (viewer && typeof raw.posted === "string" && /^\d+$/.test(raw.posted)) {
    const id = Number(raw.posted);
    if (Number.isSafeInteger(id) && id <= 2_147_483_647) {
      const [post] = tab === "people"
        ? await getDb().select({ free: listings.launchEntitled }).from(listings)
          .where(and(eq(listings.id, id), eq(listings.hostId, viewer.id)))
        : await getDb().select({ free: housingRequests.launchEntitled }).from(housingRequests)
          .where(and(eq(housingRequests.id, id), eq(housingRequests.seekerId, viewer.id)));
      launchPost = post?.free ?? false;
    }
  }

  const [homes, searches] = await Promise.all([
    exploreHomes(Boolean(viewer)).catch(() => [] as ExploreHome[]),
    listMemberSearches().catch(() => []),
  ]);
  // Names are for approved members; everything else for anyone signed in.
  const people = searches.filter(({ request }) => request.seekerId !== viewer?.id)
    .sort((a, b) => b.request.createdAt - a.request.createdAt || b.request.id - a.request.id);
  const scope = noticeboardScope(raw);
  const cityMatches = (city: string, country: string) =>
    (!scope.city || city.toLowerCase() === scope.city.toLowerCase()) && (!scope.country || country === scope.country);
  const selectedAreas = new Set(scope.districts.map(noticeboardNeighbourhood));
  const areaMatches = (area: string) => selectedAreas.has(noticeboardNeighbourhood(area));
  const inHomeScope = (home: ExploreHome) => cityMatches(home.city, home.country) && (!selectedAreas.size || areaMatches(home.area));
  const inPeopleScope = ({ request }: (typeof people)[number]) =>
    cityMatches(request.city, request.country) && (!selectedAreas.size || request.areas.some(areaMatches));
  const places = tab === "homes" ? homes : people.map(({ request: r }) => r);
  const picked = readPicked(raw, places);

  const scopeCountry = scope.country || places.find(({ city, country }) => scope.city && cityMatches(city, country))?.country;
  const selectedCity = scope.city || picked.city || (typeof raw.city === "string" ? raw.city : "");
  const selectedCountry = scopeCountry || picked.country || undefined;
  const neighbourhoods = [...new Set([...(selectedCity && selectedCountry ? areasFor(selectedCity, selectedCountry) : []), ...scope.districts])];
  const prefill = postPrefillQuery({ ...raw, city: raw.city ?? (scope.city || undefined), country: raw.country ?? scopeCountry });

  // The fit meter: with your own search post (homes) or your own home that's up (people).
  // A Newest / Best fit switch for members with a post to compare with.
  let hasOwn = false;
  let cards: { key: number; fit: number | null; label: string | null; reason: string | undefined; unknown?: boolean; node: React.ReactNode }[];
  if (tab === "homes") {
    const own = viewer ? (await getRequestsBySeeker(viewer.id).catch(() => [])).filter(isActiveRequest) : [];
    hasOwn = own.length > 0;
    const swapIds = canFilterSwaps && raw.swap === "1" ? await swapListingIds(homes.map(home => home.id)) : null;
    const scopedHomes = homes.filter(h => inPicked(h, picked) && inHomeScope(h)
      && (!roomTypes.length || roomTypes.includes(h.roomType))
      && (!(guests > 1) || h.maxGuests >= guests)
      && (raw.anmeldung !== "1" || h.anmeldung)
      && (raw.pets !== "1" || h.petsAllowed)
      && (raw.flintaOnly !== "1" || h.flintaOnly)
      && (!swapIds || swapIds.has(h.id))
      && matchesHomePreferences(h, preferences)
      && (!selectedCountry || !selectedCity || !Number.isFinite(price) || price < 0
        || quotedRates(h).some(([unit, cents]) => unit === (isPricePeriod(budgetUnit) ? budgetUnit : "night") && cents <= price * 100)));
    const hosts = await hostsForListings(scopedHomes.map((home) => home.id)).catch(() => new Map());
    cards = scopedHomes.map((h) => {
      // Your best-fitting search post here; no meter for another city or nowhere near.
      const best = bestHomeFit(h, own);
      return { key: h.id, fit: best?.fit.percent ?? null, label: best?.label ?? null, reason: best?.fit.reasons[0], unknown: best?.fit.unknown, node: <HomeRow home={h} polaroid locale={locale} footer={<PreviewContactRow complete kind="offer" listingId={h.id} member={hosts.get(h.id)} viewer={viewer} locale={locale} />} /> };
    });
  } else {
    const offers = viewer
      ? (await getListingsByHost(viewer.id).catch(() => [])).filter((l) => l.status === "published" && !l.expired && l.blocks.length > 0)
      : [];
    hasOwn = offers.length > 0;
    cards = people.filter((item) => inPicked(item.request, picked) && inPeopleScope(item)).map(({ request, member }) => {
      const best = bestPersonFit(request, offers, criteriaForListing);
      return { key: request.id, fit: best?.fit.percent ?? null, label: best?.label ?? null, reason: best?.fit.reasons[0], unknown: best?.fit.unknown, node: <PersonRow request={request} member={member} viewer={viewer} locale={locale} /> };
    });
  }
  if (byFit && hasOwn) cards = cards.map((c, i) => [c, i] as const).sort((a, b) => (b[0].fit ?? -1) - (a[0].fit ?? -1) || a[1] - b[1]).map(([c]) => c);

  const href = (change: Record<string, string | null>) => {
    const next = new URLSearchParams();
    for (const [k, v] of Object.entries({ ...raw, tab, n: null, filters: null, ...change })) {
      if (typeof v === "string" && v) next.set(k, v);
    }
    if (next.get("tab") === "homes") next.delete("tab");
    const q = next.toString();
    return q ? `/explore?${q}` : "/explore";
  };

  const selectedLocation = scope.area || selectedCity;
  const filterCount = [
    guests > 1, selectedCity && selectedCountry && Number.isFinite(price) && price >= 0, roomTypes.length > 0,
    tab === "homes" && raw.anmeldung === "1", tab === "homes" && raw.pets === "1",
    tab === "homes" && raw.flintaOnly === "1", tab === "homes" && canFilterSwaps && raw.swap === "1",
    tab === "homes" && preferences.furnished, tab === "homes" && preferences.utilities,
  ].filter(Boolean).length + (tab === "homes" ? preferences.amenities.length : 0);

  const sortSwitch = (fit: boolean, className = "") => (
    <div role="group" aria-label="Order" className={`retro-switch min-w-0 max-md:shadow-none ${className}`}>
      {([["newest", copy.newestSort], ["fit", copy.bestMatch]] as const).map(([v, label]) => (
        <Link key={v} href={v === "newest" ? href({ sort: "newest" }) : href({ sort: "fit" })} scroll={false}
              aria-current={(v === "fit") === fit ? "true" : undefined} className="retro-key min-h-11 justify-center whitespace-nowrap max-md:px-2.5">
          {label}
        </Link>
      ))}
    </div>
  );

  const renderCount = (count: number) => (
    <div className="mt-2 flex items-center justify-between gap-2" aria-live="polite">
      <p className="text-sm text-ink-muted">{copy.resultsCount(tab, count)}</p>
      <div className="hidden md:block">{sortSwitch(byFit || (tab === "homes" && dateSelected && raw.sort !== "newest"))}</div>
    </div>
  );

  // The detailed result views keep exact and near matches grouped by their existing rules.
  const results = tab === "homes"
    ? (raw.checkIn || raw.checkOut || raw.mine ? await HomesResults({ raw, renderCount }) : null)
    : await PeopleResults({ raw, renderCount });

  const publishKind = tab === "homes" ? "search" : "offer";
  const publishLabel = copy[publishKind];
  const noFitPost = byFit && !hasOwn && !results;
  const fitPrompt = noFitPost && (
    <section lang={locale} aria-labelledby="fit-publishing-title" className="mt-5 max-w-2xl border-2 border-petrol bg-[#FFFCF6] shadow-[4px_4px_0_var(--color-line-strong)]">
      <WindowTitleBar label={<h2 id="fit-publishing-title">{tab === "homes" ? copy.searchTitle : copy.offerTitle}</h2>} />
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 px-5 py-4">
        <p className="max-w-md text-[0.9375rem] text-ink">
          {tab === "homes" ? copy.searchBody : copy.offerBody}
        </p>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
          <PublishingQuickStart kind={publishKind} className="btn btn-primary">
            {publishLabel}
          </PublishingQuickStart>
        </div>
      </div>
      {!results && <p className="border-t border-line px-5 py-2 text-sm text-ink-muted">{copy.newest}</p>}
    </section>
  );

  return (
    <div className="mx-auto max-w-6xl px-4 pt-2 md:px-5 md:pt-4 pb-10 lg:px-6 lg:pt-10">
      <div className="mb-2"><BackLink href="/" /></div>
      <h1 className="v6-h1 mt-1 max-md:text-[2rem] md:mt-2">Explore.</h1>

      {/* Just posted: say so, then the ranked list does the rest. */}
      {typeof raw.posted === "string" && /^\d+$/.test(raw.posted) && viewer && (
        <Moment title={tab === "people" ? "Your home is up." : "Your search is up."} className="mt-5 max-w-xl">
          {tab === "people"
            ? "Here's who's looking, best fit with your home first. Only members can get in touch."
            : "Here are the homes, best fit with your search first. Hosts can find your search too."}{" "}
          <Link href={tab === "people" ? `/listing/${raw.posted}` : `/requests/${raw.posted}`} className="v6-link">
            {tab === "people" ? "See your post" : "See your search"}
          </Link>
          {launchPost && <p className="mt-3">
            This post can stay live through its dates. If you’d like to support SimbaCasa,{" "}
            <Link href="/membership" className="v6-link">explore membership</Link>.
          </p>}
        </Moment>
      )}

      <div className="retro-tabs mt-3 flex-wrap items-end gap-y-1 md:mt-5">
        <nav aria-label="What to explore" className="grid w-full min-w-0 grid-cols-2 items-end gap-1.5 md:flex md:w-auto">
          {(["homes", "people"] as const).map((t) => (
            <Link key={t} href={href({ tab: t, sort: null, mine: null, offer: null, ...(t === "people" && budgetUnit === "total" ? { budgetUnit: null, maxPrice: null } : {}) })} aria-current={tab === t ? "page" : undefined} scroll={false}
                  className="retro-tab justify-center whitespace-nowrap max-md:px-2 max-md:text-sm max-md:aria-[current=page]:min-h-11 max-md:aria-[current=page]:pt-0">
              {t === "homes" ? "Homes" : "People looking"}
            </Link>
          ))}
        </nav>
        <PublishingQuickStart key={publishKind} kind={publishKind} prefill={prefill}
          className="btn btn-primary max-md:hidden mb-1 ml-auto min-h-11 max-w-full gap-1.5 whitespace-normal px-2.5 text-center sm:px-3">
          <span aria-hidden="true" className="shrink-0">+</span>
          {publishLabel}
        </PublishingQuickStart>
      </div>

      <div className="flex justify-end md:hidden">
        <PublishingQuickStart key={publishKind} kind={publishKind} prefill={prefill}
          className="v6-link inline-flex min-h-11 items-center gap-1.5 text-sm">
          <span aria-hidden="true">+</span>{publishLabel}
        </PublishingQuickStart>
      </div>

      <div className="mt-1 flex flex-wrap items-start gap-2 md:mt-3">
        <div className="w-full min-w-0 md:w-auto">
          <Suspense fallback={<div className="h-11" />}>
            <LocationFilter city={selectedCity}
              cityLabel={selectedCity && selectedCountry ? `${selectedCity}, ${countryName(selectedCountry)}` : selectedCity}
              neighbourhoods={neighbourhoods} selected={scope.districts} />
          </Suspense>
        </div>
        <div className="w-full md:w-48 lg:w-56">
          <ExploreDateFilter tab={tab} start={dateSelected ? dateStart : ""} end={dateSelected ? dateEnd : ""} />
        </div>
        <DetailedSearch key={`${tab}-${raw.filters}`} tab={tab} label={copy.filters}
          initialOpen={raw.filters === "open"} scopedCountry={selectedCountry} activeCount={filterCount} canFilterSwaps={canFilterSwaps} />
        {sortSwitch(byFit || (tab === "homes" && dateSelected && raw.sort !== "newest"), "ml-auto md:hidden")}
      </div>
      {results ? (
        <>
          {fitPrompt}
          {results}
        </>
      ) : (
      <>
      {renderCount(cards.length)}
      {fitPrompt}

      {cards.length > 0 ? (
        <>
          <div className="mt-2 grid gap-4 md:mt-3 md:grid-cols-3 md:gap-x-8 md:gap-y-6">
            {cards.slice(0, shown).map((c) => (
              <div key={c.key} className={`flex min-w-0 flex-col ${hasOwn ? "md:row-span-2 md:grid md:grid-rows-subgrid md:gap-y-0" : ""}`}>
                {hasOwn && (
                  <div className="max-md:border max-md:border-b-0 max-md:border-line max-md:bg-[#FFFCF6] max-md:px-3 max-md:pt-2 pb-2 md:min-h-12">
                    {c.fit !== null ? (
                      <FitMeter percent={c.fit} unknown={c.unknown} compact />
                    ) : (
                      <p className="text-sm text-ink-muted">
                        {tab === "homes" ? "No close fit with your searches" : "No close fit with your homes"}
                      </p>
                    )}
                    {c.reason && <p className="mt-1 text-xs text-ink-muted">{c.reason}</p>}
                    {c.label && <p className="mt-1 break-words text-xs text-ink-muted" title={c.label}>{c.label}</p>}
                  </div>
                )}
                <div className={`flex flex-1 flex-col ${hasOwn ? "max-md:-mt-px" : ""}`}>{c.node}</div>
              </div>
            ))}
          </div>
          {cards.length > shown && (
            <div className="mt-6 text-center">
              <Link href={`${href({})}${href({}).includes("?") ? "&" : "?"}n=${shown + PAGE}`} scroll={false} className="btn btn-secondary">
                Show more
              </Link>
            </div>
          )}
        </>
      ) : (
        <div className="mt-3 max-w-xl border-2 border-petrol bg-[#FFFCF6] shadow-[4px_4px_0_var(--color-line-strong)]">
          <WindowTitleBar label={copy.emptyTitleBar} />
          <div className="px-4 py-3">
            <p className="text-[1.0625rem] font-medium [overflow-wrap:anywhere]">{copy.emptyTitle(tab, selectedLocation)}</p>
            {noFitPost ? (
              <p className="mt-1 text-sm text-ink-muted">{tab === "homes" ? copy.noHomeBody : copy.noGuestBody}</p>
            ) : (
              <PublishingQuickStart kind={publishKind} prefill={prefill} className="v6-link mt-1 inline-flex min-h-11 items-center text-left text-sm">
                {tab === "homes" ? copy.noHomeBody : copy.noGuestBody}
              </PublishingQuickStart>
            )}
          </div>
        </div>
      )}
      </>
      )}
    </div>
  );
}
