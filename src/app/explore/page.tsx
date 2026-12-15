import { requireVerifiedMarketplace } from "@/lib/access";
import { notFound, redirect } from "next/navigation";
import { exploreHref } from "@/lib/explore-href";
import { ExploreDateFilter } from "@/components/explore/date-filter";
import { matchesHomePreferences, readHomePreferences, readHomeTypes } from "@/lib/explore-filters";
import { quotedRates, isPricePeriod } from "@/lib/pricing";
import { fromDayNumber, toDayNumber, todayInBerlin } from "@/lib/dates";
import { swapListingIds } from "@/lib/swap";
import { PreviewContactRow } from "@/components/member-contact-row";
import { hostsForListings } from "@/lib/search";
import { noticeboardNeighbourhood, noticeboardScope } from "@/lib/noticeboard-search";
import { postPrefillQuery } from "@/lib/post-prefill";
import { PublishingQuickStart } from "@/components/publishing-quick-start";
import { and, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { housingRequests, listings } from "@/db/schema";
import Link from "next/link";
import Image from "next/image";
import { Suspense } from "react";
import { currentUser, isMember } from "@/lib/session";
import { BackLink } from "@/components/v6/back-link";
import { HomeRow } from "@/components/v6/home-row";
import { PersonRow } from "@/components/v6/person-row";
import { MatchSummary } from "@/components/explore/match-summary";
import { ExploreSort } from "@/components/explore/sort-selector";
import { acceptsStayLength, readStayLength, searchRequestsStayLength } from "@/lib/explore-stay";
import { requestPeriods } from "@/lib/request-periods";
import { LocationFilter } from "@/components/explore/location-filter";
import { Moment } from "@/components/v6/moment";
import { WindowTitleBar } from "@/components/v6/window-title-bar";
import { currencyFor } from "@/lib/currency";
import { ExploreBudgetFilter } from "@/components/explore/budget-filter";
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
  requireVerifiedMarketplace(viewer, exploreHref(tab, raw), locale === "de");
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
  const length = !dateSelected ? readStayLength(raw) : null;
  const today = todayInBerlin();
  const de = locale === "de";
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
    tab === "homes" ? exploreHomes(true).catch(() => [] as ExploreHome[]) : [],
    tab === "people" ? listMemberSearches().catch(() => []) : [],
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
  const prefill = postPrefillQuery({ ...raw, guests: undefined, city: raw.city ?? (scope.city || undefined), country: raw.country ?? scopeCountry });

  // The fit meter: with your own search post (homes) or your own home that's up (people).
  // A Newest / Best fit switch for members with a post to compare with.
  let hasOwn = false;
  let cards: { key: number; fit: number | null; node: React.ReactNode }[];
  if (tab === "homes") {
    const own = viewer?.idCheckStatus === "verified" ? (await getRequestsBySeeker(viewer.id).catch(() => [])).filter(isActiveRequest) : [];
    hasOwn = own.length > 0;
    const swapIds = canFilterSwaps && raw.swap === "1" ? await swapListingIds(homes.map(home => home.id)) : null;
    const scopedHomes = homes.filter(h => inPicked(h, picked) && inHomeScope(h)
      && (!roomTypes.length || roomTypes.includes(h.roomType))
      && (raw.anmeldung !== "1" || h.anmeldung)
      && (raw.pets !== "1" || h.petsAllowed)
      && (raw.flintaOnly !== "1" || h.flintaOnly)
      && (!swapIds || swapIds.has(h.id))
      && matchesHomePreferences(h, preferences)
      && (!length || acceptsStayLength(h, length, today))
      && (!selectedCountry || !selectedCity || !Number.isFinite(price) || price < 0
        || (h.currency === currencyFor(selectedCountry) && quotedRates(h).some(([unit, cents]) => unit === (isPricePeriod(budgetUnit) ? budgetUnit : "night") && cents <= price * 100))));
    const hosts = await hostsForListings(scopedHomes.map((home) => home.id)).catch(() => new Map());
    cards = scopedHomes.map((h) => {
      // Your best-fitting search post here; no meter for another city or nowhere near.
      const best = bestHomeFit(h, own);
      return { key: h.id, fit: best?.fit.percent ?? null, node: <HomeRow home={h} locale={locale}
        match={best && <MatchSummary fit={best.fit.percent} unknown={best.fit.unknown} reasons={best.fit.reasons} label={best.label} locale={locale} />}
        footer={<PreviewContactRow compact kind="offer" listingId={h.id} member={hosts.get(h.id)} viewer={viewer} locale={locale} />} /> };
    });
  } else {
    const offers = viewer?.idCheckStatus === "verified"
      ? (await getListingsByHost(viewer.id).catch(() => [])).filter((l) => l.status === "published" && !l.expired && l.blocks.length > 0)
      : [];
    hasOwn = offers.length > 0;
    cards = people.filter((item) => inPicked(item.request, picked) && inPeopleScope(item)
      && (!length || searchRequestsStayLength(requestPeriods(item.request), length, today))).map(({ request, member }) => {
      const best = bestPersonFit(request, offers, criteriaForListing);
      return { key: request.id, fit: best?.fit.percent ?? null, node: <PersonRow request={request} member={member} viewer={viewer} locale={locale}
        match={best && <MatchSummary fit={best.fit.percent} unknown={best.fit.unknown} reasons={best.fit.reasons} label={best.label} locale={locale} />} /> };
    });
  }
  if (byFit && hasOwn) cards = cards.map((c, i) => [c, i] as const).sort((a, b) => (b[0].fit ?? -1) - (a[0].fit ?? -1) || a[1] - b[1]).map(([c]) => c);

  const href = (change: Record<string, string | null>) => {
    const next = new URLSearchParams();
    for (const [k, v] of Object.entries({ ...raw, tab, n: null, filters: null, ...change })) {
      if (typeof v === "string" && v && (k !== "guests" || (change.tab ?? tab) === "people")) next.set(k, v);
    }
    if (next.get("tab") === "homes") next.delete("tab");
    const q = next.toString();
    return q ? `/explore?${q}` : "/explore";
  };

  const selectedLocation = scope.area || selectedCity;
  const filterCount = [
    tab === "people" && Number.isInteger(guests) && guests >= 1 && guests <= 20, scope.districts.length > 0, roomTypes.length > 0,
    tab === "homes" && raw.anmeldung === "1", tab === "homes" && raw.pets === "1",
    tab === "homes" && raw.flintaOnly === "1", tab === "homes" && canFilterSwaps && raw.swap === "1",
    tab === "homes" && preferences.furnished, tab === "homes" && preferences.utilities, tab === "homes" && preferences.smokeFree,
  ].filter(Boolean).length + (tab === "homes" ? preferences.amenities.length : 0);

  const canSortByFit = dateSelected || (hasOwn && cards.some(card => card.fit !== null));
  const sortByFit = byFit || (tab === "homes" && dateSelected && raw.sort !== "newest");
  const renderCount = (count: number) => (
    <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
      <p className="text-sm text-ink-muted" aria-live="polite">{copy.resultsCount(tab, count)}</p>
      <ExploreSort locale={locale} current={sortByFit ? "fit" : "newest"} newest={href({ sort: "newest", offer: null })}
        fit={canSortByFit && count > 0 ? href({ sort: "fit" }) : undefined} />
    </div>
  );

  // The detailed result views keep exact and near matches grouped by their existing rules.
  const results = tab === "homes"
    ? (raw.checkIn || raw.checkOut || raw.mine ? await HomesResults({ raw, renderCount }) : null)
    : await PeopleResults({ raw, renderCount, viewer, searches });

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
    <div className="explore-paper min-h-full">
    <div className="mx-auto max-w-6xl px-4 pb-10 md:px-5 lg:px-6">
      <BackLink href="/">{de ? "Zurück" : "Back"}</BackLink>
      <h1 className="mb-2 flex min-w-0 items-center gap-[10px]">
        <span className="sr-only">Explore</span>
        <Image src="/landing/explore-heading-icon.png" alt="" width={32} height={32} unoptimized
          className="size-[46px] shrink-0 [image-rendering:pixelated] sm:size-[54px]" />
        <Image src="/landing/explore-outlined.webp" alt="" width={279} height={70} unoptimized
          className="h-[30px] w-auto min-w-0 object-contain [image-rendering:pixelated] sm:h-[36px]" />
      </h1>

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

      <div className="mb-2 flex flex-wrap items-end justify-between gap-x-2 gap-y-2">
        <nav aria-label="What to explore" className="retro-tabs flex min-w-0 flex-wrap items-end gap-1.5">
          {(["homes", "people"] as const).map((t) => (
            <Link key={t} href={href({ tab: t, sort: null, mine: null, offer: null, ...(t !== tab ? { budgetUnit: null, maxPrice: null } : {}) })} aria-current={tab === t ? "page" : undefined} scroll={false}
                  className="retro-tab justify-center whitespace-nowrap max-md:px-2 max-md:text-sm max-md:aria-[current=page]:min-h-11 max-md:aria-[current=page]:pt-0">
              {t === "homes" ? (de ? "Wohnungen" : "Homes") : (de ? "Wohnungssuchende" : "People looking")}
            </Link>
          ))}
        </nav>
        <PublishingQuickStart key={publishKind} kind={publishKind} prefill={prefill}
          className="btn btn-primary btn-everyday btn-welcome-share ml-auto min-h-11 gap-1 max-sm:px-2">
          <span aria-hidden="true">+</span>{publishLabel}
        </PublishingQuickStart>
      </div>
      <div className="explore-toolbar grid grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)_auto] items-center gap-2 md:grid-cols-[auto_minmax(0,14rem)_minmax(0,10rem)_auto] md:justify-start">
        <div className="col-span-full min-w-0 md:col-span-1">
          <Suspense fallback={<div className="h-11" />}>
            <LocationFilter city={selectedCity}
              cityLabel={selectedCity && selectedCountry ? `${selectedCity}, ${countryName(selectedCountry)}` : selectedCity} />
          </Suspense>
        </div>
        <div className="min-w-0">
          <ExploreDateFilter tab={tab} start={dateSelected ? dateStart : ""} end={dateSelected ? dateEnd : ""} length={length} locale={locale} />
        </div>
        <Suspense fallback={<div className="h-11" />}>
          <ExploreBudgetFilter tab={tab} locale={locale}
            currency={selectedCity && selectedCountry ? currencyFor(selectedCountry) : undefined}
            nights={dateSelected ? toDayNumber(dateEnd) - toDayNumber(dateStart) : 0} />
        </Suspense>
        <DetailedSearch key={`${tab}-${raw.filters}`} tab={tab} label={copy.filters} locale={locale}
          initialOpen={raw.filters === "open"} scopedCountry={selectedCountry} activeCount={filterCount} canFilterSwaps={canFilterSwaps} />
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
          <div className="mt-2 grid gap-4 pt-2 md:grid-cols-3 md:gap-x-8 md:gap-y-6">
            {cards.slice(0, shown).map((c) => (
              <div key={c.key} className="flex min-w-0 flex-col">{c.node}</div>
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
            <p className="text-[1.0625rem] font-medium [overflow-wrap:anywhere]">{length ? (de ? "Keine passenden Ergebnisse für diese Aufenthaltsdauer." : "Nothing fits that length of stay yet.") : copy.emptyTitle(tab, selectedLocation)}</p>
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
    </div>
  );
}
