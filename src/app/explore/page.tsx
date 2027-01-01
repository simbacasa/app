import { catchUpOnVisit } from "@/lib/catch-up";
import { after } from "next/server";
import { cookies } from "next/headers";
import { ShareOwnPost } from "@/components/post-sharing";
import { shareablePosts } from "@/lib/shared-posts";
import { accommodationQuote, browsingRate, recurringCostsUnknown } from "@/lib/accommodation-cost";
import { budgetPerNight, withinBudget } from "@/lib/pricing";
import { convertIndicative, searchCurrencyFor } from "@/lib/exchange-rates";
import { exchangeRateSnapshot } from "@/lib/frankfurter-rates";
import { SwapToggle } from "@/components/explore/swap-toggle";
import { ExploreEmptyResults } from "@/components/explore/empty-results";
import emptyStyles from "@/components/explore/empty-results.module.css";
import { ExploreDaydreamCard, illustratedDestination } from "@/components/noticeglobe/illustrated-card";
import { RetroError } from "@/components/v6/retro-error";
import { requireNotBlocked, requireVerifiedMarketplace } from "@/lib/access";
import { redirect } from "next/navigation";
import { exploreHref } from "@/lib/explore-href";
import { ExploreDateFilter } from "@/components/explore/date-filter";
import { matchesHomePreferences, readHomePreferences, readHomeTypes } from "@/lib/explore-filters";
import { formatRate, isPricePeriod } from "@/lib/pricing";
import { fromDayNumber, toDayNumber, todayInBerlin } from "@/lib/dates";
import { swapListingIds } from "@/lib/swap";
import { PreviewContactRow } from "@/components/member-contact-row";
import { hostsForListings } from "@/lib/search";
import { exploreRadius, insideExploreRadius } from "@/lib/explore-radius";
import { citySurroundings, destinationLocations } from "@/lib/noticeglobe-scope";
import { exploreDestination, noticeGlobeDestinations } from "@/lib/noticeglobe-destinations";
import { noticeboardNeighbourhood, noticeboardScope } from "@/lib/noticeboard-search";
import { placeKeys, searchesNeighbourhood } from "@/lib/explore-area";
import { postPrefillQuery } from "@/lib/post-prefill";
import { PublishingQuickStart } from "@/components/publishing-quick-start";
import { and, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { housingRequests, listings } from "@/db/schema";
import { postEditorHref } from "@/lib/my-posts-navigation";
import Link from "next/link";
import { Suspense } from "react";
import { currentUser, isMember } from "@/lib/session";
import { onboardingReady } from "@/lib/onboarding-progress";
import { WhosHome } from "@/components/whos-home";
import { BackLink } from "@/components/v6/back-link";
import { HomeRow } from "@/components/v6/home-row";
import { PersonRow } from "@/components/v6/person-row";
import { MatchSummary } from "@/components/explore/match-summary";
import { ExploreHeading, ExploreTabs } from "@/components/explore/heading";
import { SavedOnExplore } from "@/components/explore/saved";
import { SavedPosts } from "@/components/saved-posts";
import { savedPostsHref } from "@/lib/saved-post-key";
import { savedKeys } from "@/lib/saved-posts";
import { ExploreSort } from "@/components/explore/sort-selector";
import { acceptsStayLength, freeOnDay, readOpenStart, stayLengthEnd, stayLengthLabel, stayNote, staysForLength, readStayLength, searchRequestsStayLength } from "@/lib/explore-stay";
import { requestPeriods } from "@/lib/request-periods";
import { LocationFilter } from "@/components/explore/location-filter";
import { Moment } from "@/components/v6/moment";
import { WindowTitleBar } from "@/components/v6/window-title-bar";
import { currencyFor } from "@/lib/currency";
import { ExploreBudgetFilter } from "@/components/explore/budget-filter";
import { DetailedSearch } from "@/components/explore/detailed-search";
import { ExploreGlobe } from "@/components/explore/map/explore-globe";
import { resultCount } from "@/components/explore/result-count";
import { ExploreMap } from "@/components/explore/map/explore-map";
import { ViewSwitch } from "@/components/explore/map/view-switch";
import { globePlaces, homePosts, searchPosts } from "@/components/explore/map/posts";
import { HomesResults, type OnCards, type OnCount } from "@/components/explore/homes-results";
import { ExploreLink, ExploreResults, ExploreUpdates, ResultCount } from "@/components/explore/updates";
import { PeopleResults } from "@/components/explore/people-results";
import { exploreHomes, homeGalleries, type ExploreHome } from "@/lib/explore";
import { countryName, inPicked, readPicked } from "@/lib/explore-locations";
import { getRequestsBySeeker, isActiveRequest, listMemberSearches } from "@/lib/requests";
import { getListingsByHost } from "@/lib/listings";
import { bestHomeFit, bestPersonFit } from "@/lib/detail-fit";
import { explorePlaceCookie, rememberedExploreHref } from "@/lib/explore-place";
import { criteriaForListing } from "@/lib/people-search";
import { explorePublishingCopy } from "@/lib/explore-copy";

export const metadata = { title: "Explore · SimbaCasa" };
export const dynamic = "force-dynamic";
export const maxDuration = 180; // catchUpOnVisit() runs after the page

const PAGE = 12;

/** Works the value out on first use, so posts that aren't shown cost nothing. */
function once<T>(work: () => T): () => T {
  let done: { value: T } | null = null;
  return () => (done ??= { value: work() }).value;
}

type Raw = Record<string, string | string[] | undefined>;

/**
 * Explore is browsing, not searching: what members have posted, newest
 * first, homes or people looking, narrowed only by where. Searching with
 * dates and budget stays one tap away. Browsing requires a session. Names and
 * contact follow the member access rules.
 */
export default async function ExplorePage({ searchParams }: { searchParams: Promise<Raw> }) {
  const raw = await searchParams;
  const savedTab = raw.tab === "saved";
  const mapView = raw.view === "map";
  const tab: "homes" | "people" = raw.tab === "people" ? "people" : "homes";
  const locale = raw.lang === "de" ? "de" : "en";
  const copy = explorePublishingCopy[locale];
  const requested = typeof raw.n === "string" ? Number(raw.n) : 0;
  const shown = Number.isSafeInteger(requested) ? Math.max(PAGE, requested) : PAGE;
  const byFit = raw.sort === "fit"; // ?sort=newest|fit, newest by default
  const viewer = await currentUser().catch(() => null);
  const here = savedTab ? savedPostsHref : exploreHref(tab, raw);
  if (!viewer) redirect(`/sign-in?${new URLSearchParams({ next: here })}`);
  requireNotBlocked(viewer, here, locale === "de");
  requireVerifiedMarketplace(viewer, here, locale === "de");
  if (savedTab) return <SavedOnExplore viewer={viewer} raw={raw} />;
  const remembered = rememberedExploreHref(tab, raw, (await cookies()).get(explorePlaceCookie)?.value);
  if (remembered) redirect(remembered);
  after(() => catchUpOnVisit());
  const canFilterSwaps = Boolean(viewer && isMember(viewer) && !viewer.isBanned);
  const scalar = (key: string) => typeof raw[key] === "string" ? raw[key] as string : undefined;
  const roomTypes = readHomeTypes(scalar("roomType"));
  const preferences = readHomePreferences(raw);
  const budgetUnit = scalar("budgetUnit");
  const requestedBudgetCurrency = scalar("budgetCurrency");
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
  const openStart = dateSelected ? null : readOpenStart(raw);
  const de = locale === "de";
  let launchPost = false;
  let ownSharing: boolean | undefined;
  if (viewer && typeof raw.posted === "string" && /^\d+$/.test(raw.posted)) {
    const id = Number(raw.posted);
    if (Number.isSafeInteger(id) && id <= 2_147_483_647) {
      const [post] = tab === "people"
        ? await getDb().select({ free: listings.launchEntitled }).from(listings)
          .where(and(eq(listings.id, id), eq(listings.hostId, viewer.id)))
        : await getDb().select({ free: housingRequests.launchEntitled }).from(housingRequests)
          .where(and(eq(housingRequests.id, id), eq(housingRequests.seekerId, viewer.id)));
      launchPost = post?.free ?? false;
      const kind = tab === "people" ? "offer" : "search";
      if (post) ownSharing = (await shareablePosts(kind === "offer" ? [id] : [], kind === "search" ? [id] : []))[kind].get(id);
    }
  }

  const radius = exploreRadius(raw);
  const requestedScope = noticeboardScope(raw);
  const [loadedHomes, loadedSearches, matchingDestination, list] = await Promise.all([
    tab === "homes" ? exploreHomes(viewer.id).catch(() => null) : [],
    tab === "people" ? listMemberSearches().catch(() => null) : [],
    requestedScope.city && requestedScope.country
      ? exploreDestination(requestedScope.city, requestedScope.country).catch(() => undefined)
      : undefined,
    savedKeys(viewer.id).catch(() => null),
  ]);
  const unavailable = loadedHomes === null || loadedSearches === null;
  const homes = (loadedHomes ?? []).filter(home => insideExploreRadius(radius, home.lat, home.lng));
  const searches = (loadedSearches ?? []).filter(({ request }) => insideExploreRadius(radius, request.cityLat, request.cityLng)
    && (!(canFilterSwaps && raw.swap === "1") || request.swapListingId != null));
  // Names are for approved members; everything else for anyone signed in.
  const people = searches.toSorted((a, b) => b.request.createdAt - a.request.createdAt || b.request.id - a.request.id);
  const destination = raw.boardDestination === "1" ? matchingDestination : undefined;
  const area = typeof raw.boardDestinationArea === "string" ? raw.boardDestinationArea : undefined;
  const scopedLocations = destination ? destinationLocations(destination, area) : undefined;
  const isCityScope = destination && citySurroundings(destination) && (area === "city" || area === "surroundings");
  const locationNames = (scopedLocations?.length || isCityScope ? scopedLocations : destination?.locations)?.flatMap(place => place.names);
  const scope = noticeboardScope(raw, locationNames);
  const cityMatches = (city: string, country: string) =>
    radius !== null || (locationNames ? locationNames.some(name => name.toLowerCase() === city.toLowerCase())
      : !scope.city || city.toLowerCase() === scope.city.toLowerCase()) && (!scope.country || country === scope.country);
  const selectedAreas = new Set(scope.districts.map(noticeboardNeighbourhood));
  const areaMatches = (area: string) => selectedAreas.has(noticeboardNeighbourhood(area));
  const inHomeScope = (home: ExploreHome) => cityMatches(home.city, home.country) && (!selectedAreas.size || Boolean(home.neighbourhood && areaMatches(home.neighbourhood)));
  const inPeopleScope = ({ request }: (typeof people)[number]) =>
    cityMatches(request.city, request.country) && searchesNeighbourhood(request.areas, selectedAreas);
  // Posts just outside the picked city, so the location field can offer them.
  const nearby = matchingDestination && citySurroundings(matchingDestination)
    ? new Set(destinationLocations(matchingDestination, "surroundings").flatMap(place => place.names.map(name => name.toLowerCase()))) : null;
  const isNearby = (place: { city: string; country: string }) =>
    Boolean(nearby?.has(place.city.toLowerCase())) && place.country === matchingDestination?.country;
  const postsAround = tab === "homes" ? (loadedHomes ?? []).some(isNearby)
    : (loadedSearches ?? []).some(({ request }) => isNearby(request));
  const places = tab === "homes" ? homes : people.map(({ request: r }) => r);
  const picked = readPicked(raw, places);

  const scopeCountry = scope.country || places.find(({ city, country }) => scope.city && cityMatches(city, country))?.country;
  const selectedCity = scope.city || picked.city || (typeof raw.city === "string" ? raw.city : "");
  const selectedCountry = scopeCountry || picked.country || undefined;
  // A post needs a town, so a picked region isn't carried into the form.
  const postCity = matchingDestination?.kind === "region" ? undefined : selectedCity || undefined;
  const prefill = postPrefillQuery(tab === "homes" ? {
    ...raw, place: postCity, city: postCity, country: selectedCountry,
    lat: !postCity ? undefined : scalar("boardLat") ?? (matchingDestination ? String(matchingDestination.lat) : scalar("lat")),
    lng: !postCity ? undefined : scalar("boardLng") ?? (matchingDestination ? String(matchingDestination.lng) : scalar("lng")),
    districts: scope.districts.join("|"),
    roomType: roomTypes.length === 1 ? roomTypes[0] : undefined,
    swap: canFilterSwaps ? scalar("swap") : undefined,
  } : { ...raw, guests: undefined, city: raw.city ?? postCity, country: raw.country ?? scopeCountry });

  // The fit meter: with your own search post (homes) or your own home that's up (people).
  // A Newest / Best fit switch for members with a post to compare with.
  let hasOwn = false;
  let cards: { key: number; fit: () => number | null; node: () => React.ReactNode }[];
  // Filled for the cards on screen, once we know which those are.
  let hosts: Awaited<ReturnType<typeof hostsForListings>> = new Map();
  let galleries: Awaited<ReturnType<typeof homeGalleries>> = new Map();
  if (tab === "homes") {
    const own = viewer?.idCheckStatus === "verified" ? (await getRequestsBySeeker(viewer.id).catch(() => [])).filter(isActiveRequest) : [];
    hasOwn = own.length > 0;
    const swapIds = canFilterSwaps ? await swapListingIds(homes.map(home => home.id)) : null;
    const budgetCurrency = requestedBudgetCurrency && /^[A-Z]{3}$/.test(requestedBudgetCurrency)
      ? requestedBudgetCurrency : selectedCountry ? currencyFor(selectedCountry) : "EUR";
    const filterByBudget = !dateSelected && Number.isFinite(price) && price >= 0;
    const needsExchangeRates = homes.some(home => (filterByBudget && home.currency !== budgetCurrency)
      || own.some(search => search.maxBudgetCents !== null && search.currency !== home.currency));
    const exchangeRates = needsExchangeRates ? await exchangeRateSnapshot() : null;
    const budgetUnitForFilter = isPricePeriod(budgetUnit) ? budgetUnit : "night";
    const budgetMatch = (home: typeof homes[number]) => {
      // No rent to compare. Someone who sets a budget means to pay, unless they ask for swaps.
      if (home.swapOnly) return raw.swap === "1";
      if (length) {
        const amount = convertIndicative(price * 100, budgetCurrency, home.currency, exchangeRates, today);
        if (amount === undefined) return null;
        for (const span of staysForLength(home, length, today)) {
          const nights = span.checkOut - span.checkIn;
          const quote = accommodationQuote(home, span);
          if (quote && withinBudget(quote.totalCents, budgetPerNight(amount, budgetUnitForFilter, span) * nights)) return quote.complete ? true : null;
        }
        return false;
      }
      const rate = browsingRate(home, budgetUnitForFilter);
      if (!rate) return false;
      const ask = convertIndicative(rate.cents, home.currency, budgetCurrency, exchangeRates, today);
      return ask === undefined || (ask <= price * 100 && (recurringCostsUnknown(home) || Boolean(!home.fixedStayPrice && home.oneTimeMandatoryCostCents))) ? null : ask <= price * 100;
    };
    // A weekly price next to a monthly budget: say what it comes to, in the search currency.
    const budgetEquivalent = (home: typeof homes[number]) => {
      const rate = filterByBudget && !length ? browsingRate(home, budgetUnitForFilter) : null;
      const cents = rate?.converted ? convertIndicative(rate.cents, home.currency, budgetCurrency, exchangeRates, today) : undefined;
      if (cents === undefined) return null;
      return `${de ? "etwa" : "about"} ${formatRate(Math.round(cents), budgetUnitForFilter, budgetCurrency, locale)}`;
    };
    const scopedHomes = homes.filter(h => inPicked(h, picked) && inHomeScope(h)
      && (!roomTypes.length || roomTypes.includes(h.roomType))
      && (raw.anmeldung !== "1" || h.anmeldung)
      && (raw.pets !== "1" || h.petsAllowed)
      && (raw.flintaOnly !== "1" || h.flintaOnly)
      && (raw.swap !== "1" || !swapIds || swapIds.has(h.id))
      && matchesHomePreferences(h, preferences)
      && (!length || acceptsStayLength(h, length, today))
      && (openStart === null || freeOnDay(h, Math.max(openStart, today)))
      && (!filterByBudget || budgetMatch(h) !== false));
    cards = scopedHomes.map((h) => {
      // Your best-fitting search post here; no meter for another city or nowhere near.
      const bestFit = once(() => h.own ? null : bestHomeFit(h, own, locale, exchangeRates));
      return { key: h.id, fit: () => bestFit()?.fit.percent ?? null, node: () => { const best = bestFit(); return <HomeRow budgetEquivalent={budgetEquivalent(h)} home={{ ...h, photoKeys: galleries.get(h.id), searchCurrency: filterByBudget ? searchCurrencyFor(h.currency, budgetCurrency, exchangeRates, today) : null }} locale={locale} swap={swapIds?.has(h.id)}
        match={<>
          {filterByBudget && budgetMatch(h) === null && <p className="text-sm text-ink-muted">
            {!length && !h.fixedStayPrice && h.oneTimeMandatoryCostCents ? (de ? "Wähle Reisedaten, um die einmaligen Kosten zu berücksichtigen." : "Choose stay dates to include the one-time charge.") : recurringCostsUnknown(h) ? (de ? "Nur die Miete konnte verglichen werden." : "Only rent could be compared.") : (de ? "Budgetvergleich ohne aktuellen Wechselkurs nicht möglich." : "Budget comparison unavailable without a current exchange rate.")}
          </p>}
          {best && <MatchSummary against="search" fit={best.fit.percent} unknown={best.fit.unknown} reasons={best.fit.reasons} label={best.label} locale={locale} />}
        </>}
        footer={<PreviewContactRow compact kind="offer" listingId={h.id} member={hosts.get(h.id)} viewer={viewer} locale={locale} />} />; } };
    });
  } else {
    const offers = viewer?.idCheckStatus === "verified"
      ? (await getListingsByHost(viewer.id).catch(() => [])).filter((l) => l.status === "published" && !l.expired && (l.blocks.length > 0 || l.openEndedStartDay !== null))
      : [];
    hasOwn = offers.length > 0;
    const seekerRates = offers.some(offer => people.some(({ request }) => request.maxBudgetCents !== null && request.currency !== offer.currency))
      ? await exchangeRateSnapshot() : null;
    cards = people.filter((item) => inPicked(item.request, picked) && inPeopleScope(item)
      && (!length || searchRequestsStayLength(requestPeriods(item.request), length, today, item.request.flexibleDuration, item.request.checkOut === null ? { startDay: item.request.checkIn, minimumNights: item.request.openEndedMinimumNights, flexible: item.request.datesFlexible } : undefined))).map(({ request, member }) => {
      const bestFit = once(() => request.seekerId === viewer?.id ? null : bestPersonFit(request, offers, criteriaForListing, locale, seekerRates));
      return { key: request.id, fit: () => bestFit()?.fit.percent ?? null, node: () => { const best = bestFit(); return <PersonRow request={request} member={member} viewer={viewer} locale={locale}
        match={best && <MatchSummary against="home" editHref={best.fit.homeIncomplete ? postEditorHref(`/listing/${best.home.id}`, null, "detail", de) : null} fit={best.fit.percent} unknown={best.fit.unknown} reasons={best.fit.reasons} label={best.label} locale={locale} />} />; } };
    });
  }
  if (byFit && hasOwn) cards = cards.map((c) => [c, c.fit() ?? -1] as const).sort((a, b) => b[1] - a[1]).map(([c]) => c);

  const href = (change: Record<string, string | null>) => {
    const next = new URLSearchParams();
    for (const [k, v] of Object.entries({ ...raw, tab, n: null, filters: null, ...change })) {
      if (typeof v === "string" && v && (k !== "guests" || (change.tab ?? tab) === "people")) next.set(k, v);
    }
    if (next.get("tab") === "homes") next.delete("tab");
    const q = next.toString();
    return q ? `/explore?${q}` : "/explore";
  };

  const tabHref = (t: "homes" | "people") =>
    href({ tab: t, sort: null, mine: null, offer: null, ...(t !== tab ? { budgetUnit: null, maxPrice: null } : {}),
      // Hosts say when their home is free, not how long someone stays.
      ...(t !== tab && length ? { when: null, length: null, lengthUnit: null, moveIn: null, earliest: null, latest: null } : {}) });

  const filterCount = [
    tab === "people" && Number.isInteger(guests) && guests >= 1 && guests <= 20, roomTypes.length > 0,
    tab === "homes" && raw.anmeldung === "1", tab === "homes" && raw.pets === "1",
    tab === "homes" && raw.flintaOnly === "1",
    tab === "homes" && preferences.furnished, tab === "homes" && preferences.utilities, tab === "homes" && preferences.smokeFree,
  ].filter(Boolean).length + (tab === "homes" ? preferences.amenities.length + (preferences.care?.length ?? 0) : 0);

  const canSortByFit = dateSelected || (hasOwn && cards.some(card => card.fit() !== null));
  const sortByFit = byFit || (dateSelected && raw.sort !== "newest");
  const sort = (small = false) => <ExploreSort small={small} locale={locale} current={sortByFit ? "fit" : "newest"}
    newest={href({ sort: "newest", offer: null })} fit={canSortByFit || !results ? href({ sort: "fit" }) : undefined} />;

  const illustratedPlace = selectedCity ? illustratedDestination(selectedCity, selectedCountry) : null;
  const illustration = illustratedPlace && (
    <div data-explore-easter-egg className="flex min-w-0 flex-col">
      <ExploreDaydreamCard place={illustratedPlace} category={tab === "homes" ? "home" : "search"} de={de} />
    </div>
  );
  const matchesLocation = (place: { city: string; country: string }) =>
    cityMatches(place.city, place.country) && inPicked(place, picked)
    && (radius || locationNames || !selectedCity || place.city.toLowerCase() === selectedCity.toLowerCase())
    && (radius || !selectedCountry || place.country === selectedCountry);
  const hasRealPostsInLocation = tab === "homes"
    ? homes.some(matchesLocation)
    : people.some(({ request }) => matchesLocation(request));
  const hasFilters = Boolean((canFilterSwaps && raw.swap === "1") || filterCount || length || openStart !== null || raw.checkIn || raw.checkOut || raw.mine || raw.offer
    || scope.districts.length || scope.area || radius || raw.bbox || (selectedCity && selectedCountry && Number.isFinite(price) && price >= 0));
  const reset = new URLSearchParams(tab === "people" ? { tab } : {});
  if (de) reset.set("lang", "de");
  if (mapView) reset.set("view", "map");
  if (selectedCity) reset.set("boardCity", selectedCity);
  if (selectedCountry) reset.set(selectedCity ? "boardCountry" : "country", selectedCountry);
  if (destination) {
    reset.set("boardDestination", "1");
    if (area) reset.set("boardDestinationArea", area);
  }
  if (typeof raw.boardLat === "string" && typeof raw.boardLng === "string") {
    reset.set("boardLat", raw.boardLat);
    reset.set("boardLng", raw.boardLng);
  }
  if (!selectedCity && picked.continent) reset.set("continent", picked.continent);
  const resetHref = reset.size ? `/explore?${reset}` : "/explore";
  const noMatches = Boolean(radius) || (canFilterSwaps && raw.swap === "1") || hasRealPostsInLocation || (!selectedCity && hasFilters);
  const emptyResults = <ExploreEmptyResults tab={tab} city={selectedCity} locale={locale} prefill={prefill}
    resetHref={noMatches ? resetHref : undefined} illustration={illustration} />;
  const illustratedTail = illustration && <div className="mt-4 max-w-sm">{illustration}</div>;

  // The detailed result views keep exact and near matches grouped by their existing rules.
  let found = { count: cards.length, close: 0 };
  let fits = false;
  const onCount: OnCount = (count, close, fitsSearch = false) => { found = { count, close }; fits = fitsSearch; };
  let detailed: Parameters<OnCards>[0] | undefined;
  const onCards: OnCards | undefined = mapView ? cards => { detailed = cards; } : undefined;
  const results = unavailable ? null : tab === "homes"
    ? (raw.checkIn || raw.checkOut || raw.mine ? await HomesResults({ raw, empty: emptyResults, illustratedTail, locationNames, onCount, onCards }) : null)
    : await PeopleResults({ raw, viewer, searches, empty: emptyResults, illustratedTail, locationNames, onCount, onCards });

  const visibleCards = results || unavailable || mapView ? [] : cards.slice(0, shown);
  if (tab === "homes") {
    const ids = visibleCards.map(card => card.key);
    const pictured = mapView && !unavailable && selectedCity ? cards.map(card => card.key) : ids;
    [hosts, galleries] = await Promise.all([hostsForListings(pictured).catch(() => new Map()), homeGalleries(pictured).catch(() => new Map())]);
  }

  const onMap = mapView && !unavailable && !results ? detailed ?? cards.map(({ key, node }) => ({ key, card: node() })) : [];
  let map: React.ReactNode = null;
  if (onMap.length && !selectedCity) {
    const ids = new Set(onMap.map(card => card.key));
    const posts = tab === "homes" ? homes.filter(home => ids.has(home.id))
      : searches.filter(({ request }) => ids.has(request.id)).map(({ request: r }) => ({ city: r.city, country: r.country, lat: r.cityLat, lng: r.cityLng }));
    map = <ExploreGlobe kind={tab} de={de} places={globePlaces(posts, await noticeGlobeDestinations().catch(() => []),
      change => href({ continent: null, country: null, city: null, ...change }), locale)} />;
  } else if (onMap.length) {
    const posts = tab === "homes" ? homePosts(onMap, homes, isNearby, locale, galleries)
      : searchPosts(onMap, searches, viewer, selectedCity, isNearby, locale);
    const spot = posts.find(post => post.spots.length)?.spots[0];
    const [lat, lng] = [Number(scalar("boardLat")), Number(scalar("boardLng"))];
    const centre = matchingDestination ?? (lat || lng ? { lat, lng } : spot);
    map = centre && <ExploreMap kind={tab} posts={posts} de={de} count={resultCount(tab, onMap.length, { fits, locale })} place={{ name: selectedCity, country: countryName(selectedCountry ?? "", locale), lat: centre.lat, lng: centre.lng }}
      scope={[scope.districts.join("|"), destination && (area ?? "all"), scalar("radiusKm")].join(";")}
      wide={Boolean(destination && citySurroundings(destination) && area !== "city")}
      globe={href({ ...Object.fromEntries(placeKeys.map(key => [key, null])), offer: null,
        // Without the city a budget would count as euros.
        ...(scalar("maxPrice") && !scalar("budgetCurrency") ? { budgetCurrency: currencyFor(selectedCountry ?? "") } : {}) })} />;
  }

  // Homes without a neighbourhood can't be picked by one, so say that they exist.
  const unnamedHomes = selectedAreas.size > 0 && homes.some(home => !home.own && !home.neighbourhood && cityMatches(home.city, home.country));

  // The empty page names what is missing and has its own post button, so the row above it goes.
  const nothingPosted = !unavailable && !noMatches && found.count === 0 && found.close === 0;

  const publishKind = tab === "homes" ? "search" : "offer";
  const publishLabel = copy[publishKind];
  // Without an own post to compare with, "Best match" explains what it needs.
  const noFitPost = byFit && !canSortByFit && !results && !mapView && cards.length > 0;
  const fitPrompt = noFitPost && (
    <section lang={locale} aria-labelledby="fit-publishing-title" className="mt-5 max-w-2xl border-2 border-petrol bg-[#FFFCF6] shadow-[4px_4px_0_var(--color-line-strong)]">
      <WindowTitleBar label={<h2 id="fit-publishing-title">{tab === "homes" ? copy.searchTitle : hasOwn ? copy.offer : copy.offerTitle}</h2>} />
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 px-5 py-4">
        <p className="max-w-md text-[0.9375rem] text-ink">
          {tab === "homes" ? copy.searchBody : copy.offerBody}
        </p>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
          <PublishingQuickStart kind={publishKind} prefill={prefill} className="btn btn-primary">
            {publishLabel}
          </PublishingQuickStart>
        </div>
      </div>
      {!results && <p className="border-t border-line px-5 py-2 text-sm text-ink-muted">{copy.newest}</p>}
    </section>
  );

  return (
    <ExploreUpdates>
    <SavedPosts cards="save" saved={list?.saved} own={list?.own}>
    <div className="explore-paper min-h-full">
    <div className="mx-auto max-w-6xl px-4 pb-10 md:px-5 lg:px-6">
      <BackLink href="/">{de ? "Zurück" : "Back"}</BackLink>
      <ExploreHeading />

      {/* Just posted: say so, then the ranked list does the rest. */}
      {typeof raw.posted === "string" && /^\d+$/.test(raw.posted) && viewer && (
        <Moment title={tab === "people" ? "Your home is on the map!" : "Your search is on the map!"} className="mt-5 max-w-xl" postKind={tab === "people" ? "offer" : "search"}>
          {tab === "people"
            ? "Here's who's looking, best fit with your home first."
            : "Homes that best fit your search appear first. Members with a suitable home can find your search too."}{" "}
          <Link href={tab === "people" ? `/listing/${raw.posted}` : `/requests/${raw.posted}`} className="v6-link">
            {tab === "people" ? "See your post" : "See your search"}
          </Link>
          {ownSharing !== undefined && <div className="mt-3">
            <ShareOwnPost kind={tab === "people" ? "offer" : "search"} id={Number(raw.posted)} isPublic={ownSharing} title={tab === "people" ? "Share your home offer" : "Share your home search"} />
          </div>}
          {launchPost && <p className="mt-3">
            If you’d like to support SimbaCasa,{" "}
            <Link href="/membership" className="v6-link">explore membership</Link>.
          </p>}
        </Moment>
      )}

      <div className="explore-toolbar">
        <ExploreTabs current={tab} de={de} hrefs={{ homes: tabHref("homes"), people: tabHref("people"),
          saved: href({ tab: "saved", from: tab === "people" ? tab : null }) }} />
        <div className="explore-location min-w-0">
          <Suspense fallback={<div className="h-11" />}>
            <LocationFilter city={selectedCity} country={selectedCountry} postsAround={postsAround}
              cityLabel={selectedCity && selectedCountry ? `${selectedCity}, ${countryName(selectedCountry)}` : selectedCity}
              destination={matchingDestination ? { name: matchingDestination.name, country: matchingDestination.country, lat: matchingDestination.lat, lng: matchingDestination.lng, kind: matchingDestination.kind, locations: matchingDestination.locations } : undefined} />
          </Suspense>
        </div>
        <div className="explore-when min-w-0">
          <ExploreDateFilter tab={tab} start={dateSelected ? dateStart : ""} end={dateSelected ? dateEnd : ""} length={length} openStart={openStart} locale={locale} />
        </div>
        <div className="explore-budget min-w-0"><Suspense fallback={<div className="h-11" />}>
          <ExploreBudgetFilter tab={tab} locale={locale}
            currency={selectedCity && selectedCountry ? currencyFor(selectedCountry) : undefined}
            nights={dateSelected ? toDayNumber(dateEnd) - toDayNumber(dateStart) : 0}
            lengthNights={length ? stayLengthEnd(length.moveIn ?? today, length) - (length.moveIn ?? today) : 0} />
        </Suspense></div>
        <div className="explore-filters min-w-0"><DetailedSearch triggerClassName="explore-control justify-center gap-1" key={`${tab}-${raw.filters}`} tab={tab} label={copy.filters} locale={locale}
          initialOpen={raw.filters === "open"} scopedCountry={selectedCountry} activeCount={filterCount}
          phone={{ swaps: canFilterSwaps, activeCount: filterCount + (canFilterSwaps && raw.swap === "1" ? 1 : 0) }} /></div>
        {/* Order means nothing on the map or the globe. Its place stays free, so nothing jumps. */}
        <div className="explore-sort min-w-0">{!mapView && sort()}</div>
        {canFilterSwaps && <SwapToggle active={raw.swap === "1"}
          href={href({ swap: raw.swap === "1" ? null : "1", offer: null, n: null })}
          label={de ? "Nur Wohnungstausch" : "Home swaps only"} />}
        {!nothingPosted && <div className="explore-row">
          {!unavailable && <ResultCount tab={tab} {...found} fits={fits} locale={locale} inMap={map ? (selectedCity ? "city" : "globe") : undefined} />}
          <ViewSwitch map={mapView} de={de} hrefs={{ list: href({ view: null }), map: href({ view: "map" }) }} />
          {!mapView && found.count + found.close > 0 && sort(true)}
        </div>}
        {!nothingPosted && <PublishingQuickStart key={publishKind} kind={publishKind} prefill={prefill} locale={locale} accent
          className="explore-publish min-h-11 gap-1 px-3">
          <span aria-hidden="true">+</span>{publishLabel}
        </PublishingQuickStart>}
      </div>
      <ExploreResults locale={locale}>
      {unnamedHomes && <p className="mt-4 text-sm text-ink-muted">
        {de ? `Manche Wohnangebote in ${selectedCity} nennen keinen Stadtteil. ` : `Some homes in ${selectedCity} don’t say which neighbourhood they’re in. `}
        <ExploreLink href={href({ districts: null, boardArea: null })} className="v6-link">{de ? `Ganz ${selectedCity} ansehen` : `See all of ${selectedCity}`}</ExploreLink>
      </p>}
      {unavailable ? <div className="mt-4"><RetroError>{de ? "Beiträge sind gerade nicht verfügbar." : "Posts are temporarily unavailable."}</RetroError></div>
      : results ? <div className={emptyStyles.detailed}>{results}</div> : (
      <>
      {fitPrompt}

      {map ? map : cards.length > 0 ? (
        <>
          {tab === "homes" && (length || openStart !== null) && <p className="mt-1 text-sm text-ink-muted">
            {stayNote({ start: length ? length.moveIn ?? length.earliest ?? null : openStart, end: length?.latest ?? null, length: length && stayLengthLabel(length.amount, length.unit, de) }, de)}
          </p>}
          <div className="mt-3 grid gap-4 pt-1 md:grid-cols-3 md:gap-x-6 md:gap-y-6">
            {visibleCards.map((c) => (
              <div key={c.key} className="flex min-w-0 flex-col">{c.node()}</div>
            ))}
            {cards.length <= shown && illustration}
          </div>
          {cards.length > shown && (
            <div className="mt-6 text-center">
              <Link href={`${href({})}${href({}).includes("?") ? "&" : "?"}n=${shown + PAGE}`} scroll={false} className="btn btn-secondary">
                Show more
              </Link>
            </div>
          )}
        </>
      ) : emptyResults}
      </>
      )}
      </ExploreResults>
    </div>
    {onboardingReady(viewer) && <WhosHome />}
    </div>
    </SavedPosts>
    </ExploreUpdates>
  );
}
