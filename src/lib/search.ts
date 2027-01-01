import { neighbourhoodFit, type NeighbourhoodFit } from "./neighbourhood-fit";
import { requiresMatchConfirmation } from "./match-certainty";
import { accommodationQuote, type AccommodationCosts } from "./accommodation-cost";
import { convertIndicative, searchCurrencyFor, type SearchCurrency } from "./exchange-rates";
import { exchangeRateSnapshot } from "./frankfurter-rates";
import { listingPhotoGroups } from "./listing-photo-groups";
/**
 * The search service: runs both passes and assembles the results page.
 *
 * Query budget matters — D1's free tier allows 50 queries per Worker
 * invocation — so everything is batched. A search costs 6 queries regardless
 * of how many listings come back, never one per listing.
 */
import { getSql } from "@/db";
import { sql as drizzleSql } from "drizzle-orm";
import type { Executor } from "./post-limits";
import {
  exactMatchQuery, relaxedQuery, flexibleMatchQuery, openEndedMatchQuery, blocksForListingsQuery,
  flexibleDaysForListingsQuery, coverPhotosQuery, hostsForListingsQuery, type SearchParams,
} from "./search-query";
import {
  scoreNearMiss, compareNearMiss, countFlexibleNights, nearBudget, withinNearBudget, NEAR_MISS_LIMIT,
  type Block, type NearMiss, type HostTerms,
} from "./matching";
import { availabilityThrough, openEndedBudget } from "./open-ended-availability";
import { requestHousingFilters, type HousingRequest } from "./requests";
import { todayInBerlin } from "./dates";
import { budgetPerNight, nightsPerPeriod, stayPricePerNight, withinBudget, type FixedStayPrice } from "./pricing";
import { flexibleStays } from "./flexible-search";
import { areaOf } from "./visibility";

import type { StickerPreferences } from "./profile-sticker";
import type { CoverFraming } from "./property-details";

interface ListingRow {
  open_ended_start_day: number | null;
  id: number;
  host_id: string;
  title: string;
  description: string | null;
  address: string;
  neighbourhood: string | null;
  city: string;
  country: string;
  lat: number;
  lng: number;
  fixed_stay_price: FixedStayPrice | null;
  price_night_cents: number | null;
  price_week_cents: number | null;
  price_month_cents: number | null;
  price_per_night_cents: number;
  swap_only: boolean;
  room_type: "whole_flat" | "shared";
  flatmate_count: number | null;
  max_guests: number | null;
  flinta_only: boolean;
  anmeldung: boolean;
  pets_allowed: boolean;
  deposit_cents: number;
  currency: string;
  mandatory_costs?: AccommodationCosts["mandatoryCosts"];
  utility_status?: AccommodationCosts["utilityStatus"];
  utilities_included?: AccommodationCosts["utilitiesIncluded"];
  one_time_mandatory_cost_cents?: number | null;
  recurring_mandatory_cost?: AccommodationCosts["recurringMandatoryCost"];
  min_nights: number | null;
  max_nights: number | null;
  status: string;
  cover_framing?: CoverFraming | null;
  created_at: number;
  updated_at: number;
  match_changed_at: number;
}

export interface ResultListing extends AccommodationCosts {
  city?: string;
  country?: string;
  id: number;
  title: string;
  /** Neighbourhood and city, never the street: fine for anyone to see. */
  area: string;
  description: string | null;
  lat: number;
  lng: number;
  fixedStayPrice?: FixedStayPrice | null;
  priceNightCents: number | null;
  priceWeekCents: number | null;
  priceMonthCents: number | null;
  pricePerNightCents: number;
  /** ISO 4217: every price above is in it. */
  currency: string;
  /** Set when the budget is in another currency: what the prices are worth in it. */
  searchCurrency?: SearchCurrency | null;
  roomType: "whole_flat" | "shared";
  flatmateCount: number | null;
  maxGuests: number | null;
  flintaOnly: boolean;
  depositCents: number;
  anmeldung: boolean;
  petsAllowed: boolean;
  minNights: number | null;
  maxNights: number | null;
  blocks: Block[];
  coverPhotoKey: string | null;
  photoKeys?: string[];
  coverFraming?: CoverFraming | null;
  /** Nights of the requested stay the host marked "maybe". Exact matches only. */
  flexibleNights: number;
  neighbourhoodFit?: NeighbourhoodFit;
  /** When it was posted (ms since epoch): the date stamp on its photo. */
  createdAt: number;
  matchChangedAt?: number;
  openEndedStartDay?: number | null;
  matchingStay?: { checkIn: number; checkOut: number };
}

export interface SearchResults {
  exact: ResultListing[];
  budgetUnknown?: ResultListing[];
  unconfirmed?: ResultListing[];
  nearMisses: (ResultListing & { near: NearMiss })[];
  /** Check-in as searched, after clamping to today. */
  checkIn: number;
  checkOut: number;
}

type SearchQuery = { sql: string; binds: unknown[] };

async function searchRows<Row extends Record<string, unknown>>(query: SearchQuery, db?: Executor): Promise<Row[]> {
  if (!db) return getSql().unsafe<Row[]>(query.sql, query.binds as never[]);
  // Query builders emit numbered parameters. Bind those same values on the edit transaction.
  const chunks = query.sql.split(/\$(\d+)/);
  const statement = drizzleSql.join(chunks.map((chunk, index) => index % 2
    ? drizzleSql`${drizzleSql.param(query.binds[Number(chunk) - 1])}` : drizzleSql.raw(chunk)), drizzleSql.raw(""));
  return (await db.execute(statement)) as unknown as Row[];
}

/** Dates of the same homes, read once and shared by several searches over unchanged data. */
export type SharedAvailability = Map<string, Promise<[Map<number, Block[]>, Map<number, number[]>]>>;

/** `exactOnly` skips near misses and photos, for callers that only need to know what matches. */
export async function runSearch(raw: SearchParams & { swapOnly?: boolean; includeGallery?: boolean; exactOnly?: boolean },
  db?: Executor, shared?: SharedAvailability): Promise<SearchResults> {
  // Never search the past: a block that has expired must not match.
  const today = todayInBerlin();
  const params: SearchParams = {
    ...raw,
    checkIn: Math.max(raw.checkIn, today),
    swapActiveSince: raw.swapOnly ? today : undefined,
    includeSwapOnly: raw.swapOnly || raw.includeSwapOnly,
  };
  if (params.checkOut <= params.checkIn) {
    return { exact: [], nearMisses: [], checkIn: params.checkIn, checkOut: params.checkOut };
  }

  const stay = { checkIn: params.checkIn, checkOut: params.checkOut };

  const compareCurrencies = Boolean(params.budgetCurrency &&
    (params.totalBudgetCents !== undefined || params.flexibleBudgetCents !== undefined || params.maxPricePerNightCents !== null));
  const candidates = compareCurrencies ? { ...params, budgetCurrency: undefined, maxPricePerNightCents: null, allCandidates: true } : params;
  // Amounts in different currencies cannot share a raw SQL budget cutoff.
  const exactQ = params.flexibleDuration ? flexibleMatchQuery(candidates) : exactMatchQuery(candidates);
  const exactRows = await searchRows<ListingRow & Record<string, unknown>>(exactQ, db);

  // 2. relaxed net for near-misses, excluding what already matched
  const relaxedRows = params.flexibleDuration || raw.exactOnly ? []
    : await searchRows<ListingRow & Record<string, unknown>>(relaxedQuery(candidates, exactRows.map((r) => r.id)), db);

  const allIds = [...exactRows, ...relaxedRows].map((r) => r.id);
  if (allIds.length === 0) {
    return { exact: [], nearMisses: [], checkIn: params.checkIn, checkOut: params.checkOut };
  }

  // 3-5. batched lookups: blocks, flexible days, cover photos
  const key = allIds.join();
  let availability = shared?.get(key);
  if (!availability) {
    availability = Promise.all([fetchBlocks(allIds, db), fetchFlexibleDays(allIds, db)]);
    shared?.set(key, availability);
  }
  const [[blocksByListing, flexByListing], photoByListing] = await Promise.all([
    availability,
    raw.exactOnly ? new Map<number, string[]>() : fetchListingPhotos(allIds, raw.includeGallery, db),
  ]);

  const toResult = (row: ListingRow): ResultListing => ({
    id: row.id,
    title: row.title, city: row.city, country: row.country,
    area: areaOf(row.address, row.city, row.neighbourhood),
    neighbourhoodFit: neighbourhoodFit(params.preferredNeighbourhoods, row.neighbourhood, row.city),
    description: row.description,
    lat: row.lat,
    lng: row.lng,
    fixedStayPrice: row.fixed_stay_price,
    priceNightCents: row.price_night_cents,
    priceWeekCents: row.price_week_cents,
    priceMonthCents: row.price_month_cents,
    pricePerNightCents: row.price_per_night_cents,
    swapOnly: row.swap_only,
    currency: row.currency,
    mandatoryCosts: row.mandatory_costs,
    utilityStatus: row.utility_status,
    utilitiesIncluded: row.utilities_included,
    recurringMandatoryCost: row.recurring_mandatory_cost,
    oneTimeMandatoryCostCents: row.one_time_mandatory_cost_cents,
    roomType: row.room_type,
    flatmateCount: row.flatmate_count,
    maxGuests: row.max_guests,
    flintaOnly: row.flinta_only,
    anmeldung: row.anmeldung,
    petsAllowed: row.pets_allowed,
    depositCents: row.deposit_cents,
    minNights: row.min_nights,
    maxNights: row.max_nights,
    blocks: blocksByListing.get(row.id) ?? [],
    openEndedStartDay: row.open_ended_start_day,
    coverPhotoKey: photoByListing.get(row.id)?.[0] ?? null,
    coverFraming: row.cover_framing,
    photoKeys: photoByListing.get(row.id),
    flexibleNights: countFlexibleNights(flexByListing.get(row.id) ?? [], stay),
    // int8 arrives from the driver as a string.
    createdAt: Number(row.created_at),
    matchChangedAt: Number(row.match_changed_at),
  });

  // A budget is compared with what these dates would actually cost
  // (stayPricePerNight), not the cheapest rate: the SQL's cheapest-rate check
  // is only a first cut. A place quoting just €900/month isn't within €40 a
  // night for a 5-night stay, so it moves down to the near misses.
  const span = { checkIn: params.checkIn, checkOut: params.checkOut };
  const budget = params.maxPricePerNightCents;
  const quote = (listing: ResultListing) => accommodationQuote(listing, span);
  const allRows = [...exactRows, ...relaxedRows];
  const rates = (compareCurrencies || params.flexibleBudgetCents !== undefined
      ? allRows.some(row => row.currency !== params.budgetCurrency)
      : !raw.exactOnly && exactRows.some(row => row.currency !== exactRows[0].currency))
    ? await exchangeRateSnapshot() : null;
  const inSearchCurrency = (row: ListingRow): ResultListing => ({
    ...toResult(row), searchCurrency: searchCurrencyFor(row.currency, params.budgetCurrency, rates, today),
  });
  const exactAll = exactRows.map(inSearchCurrency);
  function splitConfirmed(candidates: ResultListing[]) {
    const exact: ResultListing[] = [];
    const unconfirmed: ResultListing[] = [];
    for (const listing of candidates) {
      const needsConfirmation = requiresMatchConfirmation(listing.flexibleNights,
        params.guests !== null && listing.maxGuests === null);
      (needsConfirmation || listing.neighbourhoodFit !== "preferred" ? unconfirmed : exact).push(listing);
    }
    return { exact, ...(unconfirmed.length ? { unconfirmed } : {}) };
  }
  if (params.flexibleDuration) {
    const exact: ResultListing[] = [];
    const budgetUnknown: ResultListing[] = [];
    const nearMisses: SearchResults["nearMisses"] = [];
    const window = { startDay: params.checkIn, endDay: params.checkOut };
    for (const listing of exactAll) {
      const convertedBudget = listing.swapOnly || params.flexibleBudgetCents === undefined ? null
        : params.budgetCurrency ? convertIndicative(params.flexibleBudgetCents, params.budgetCurrency, listing.currency, rates, today)
          : params.flexibleBudgetCents;
      let confirmed: ResultListing | undefined;
      let uncertain: ResultListing | undefined;
      let nearMatch: SearchResults["nearMisses"][number] | undefined;
      for (const { startDay, endDay } of flexibleStays(window, params.flexibleDuration, availabilityThrough(listing.blocks, listing.openEndedStartDay, window.endDay), { ...listing, tentativeDays: flexByListing.get(listing.id) })) {
        const matchingStay = { checkIn: startDay, checkOut: endDay };
        const nights = endDay - startDay;
        const flexibleNights = countFlexibleNights(flexByListing.get(listing.id) ?? [], matchingStay);
        const candidate = { ...listing, matchingStay, flexibleNights };
        const cost = convertedBudget === null ? null : accommodationQuote(listing, matchingStay);
        const perNight = convertedBudget == null ? null : params.budgetPeriod
          ? budgetPerNight(convertedBudget, params.budgetPeriod, matchingStay) : convertedBudget / nights;
        if (convertedBudget === null || (perNight !== null && cost?.complete && withinBudget(cost.totalCents, perNight * nights))) {
          if (!confirmed || flexibleNights / nights < confirmed.flexibleNights / (confirmed.matchingStay!.checkOut - confirmed.matchingStay!.checkIn)) confirmed = candidate;
          if (!flexibleNights) break;
        } else if (perNight === null || !cost || (!cost.complete && withinBudget(cost.totalCents, perNight * nights))) {
          uncertain ??= candidate;
          if (convertedBudget === undefined) break;
        } else {
          const near = scoreNearMiss({ ...listing, pricePerNightCents: cost.totalCents / nights }, {
            stay: matchingStay, guests: params.guests, maxPricePerNightCents: perNight,
            budgetPeriod: params.budgetPeriod ?? "total",
            budgetPeriodNights: params.budgetPeriod ? nightsPerPeriod(params.budgetPeriod, matchingStay) : nights,
          });
          if (near && nearBudget(near) && (!nearMatch || compareNearMiss({ ...candidate, near }, nearMatch) < 0)) nearMatch = { ...candidate, near };
        }
      }
      if (confirmed) exact.push(confirmed);
      else if (uncertain) budgetUnknown.push(uncertain);
      else if (nearMatch) nearMisses.push(nearMatch);
    }
    // Cheapest first here too: per night, as the stays can differ in length.
    const nightly = (listing: ResultListing) => {
      const total = accommodationQuote(listing, listing.matchingStay!)?.totalCents;
      const cents = total === undefined ? undefined
        : convertIndicative(total, listing.currency, params.budgetCurrency ?? exactRows[0].currency, rates, today);
      return cents === undefined ? Infinity : cents / (listing.matchingStay!.checkOut - listing.matchingStay!.checkIn);
    };
    const byCost = (list: ResultListing[]) => list.map(listing => ({ listing, cost: nightly(listing) }))
      .sort((a, b) => (a.cost === b.cost ? 0 : a.cost - b.cost) || a.listing.id - b.listing.id).map(({ listing }) => listing);
    return { ...splitConfirmed(byCost(exact)), budgetUnknown: byCost(budgetUnknown), nearMisses: nearMisses.sort(compareNearMiss).slice(0, NEAR_MISS_LIMIT), ...stay };
  }
  const budgetInListingCurrency = (listing: ResultListing) => {
    const amount = params.totalBudgetCents ?? budget;
    if (amount === null || listing.swapOnly) return null;
    return params.budgetCurrency
      ? convertIndicative(amount, params.budgetCurrency, listing.currency, rates, today)
      : amount;
  };
  const exact: ResultListing[] = [];
  const budgetUnknown: ResultListing[] = [];
  const overBudget: ResultListing[] = [];
  for (const listing of exactAll) {
    const limit = budgetInListingCurrency(listing);
    const cost = quote(listing);
    const amount = cost ? params.totalBudgetCents === undefined ? cost.totalCents / (span.checkOut - span.checkIn) : cost.totalCents : undefined;
    if (limit === null) exact.push(listing);
    else if (limit === undefined || amount === undefined) budgetUnknown.push(listing);
    else if (withinBudget(amount, limit) && !cost?.complete) budgetUnknown.push(listing);
    else if (withinBudget(amount, limit)) exact.push(listing);
    else overBudget.push(listing);
  }
  // Cheapest first by what the stay costs in full, not by rent alone.
  // In one currency, or ¥100,000 would count as more than £1,000.
  const sortCurrency = params.budgetCurrency ?? exactRows[0]?.currency;
  const fullCost = (listing: ResultListing) => {
    const total = quote(listing)?.totalCents;
    return total === undefined ? Infinity : convertIndicative(total, listing.currency, sortCurrency, rates, today) ?? Infinity;
  };
  const costs = new Map(exact.map(listing => [listing.id, fullCost(listing)]));
  exact.sort((a, b) => (costs.get(a.id) === costs.get(b.id) ? 0 : costs.get(a.id)! - costs.get(b.id)!) || a.id - b.id);
  const nearMisses = [...overBudget, ...relaxedRows.map(inSearchCurrency)]
    .map((listing) => {
      const limit = budgetInListingCurrency(listing);
      if (limit === undefined) return null;
      const nights = span.checkOut - span.checkIn;
      const total = quote(listing)?.totalCents;
      const host: HostTerms = {
        blocks: availabilityThrough(listing.blocks, listing.openEndedStartDay, span.checkOut),
        minNights: listing.minNights,
        maxNights: listing.maxNights,
        maxGuests: listing.maxGuests,
        pricePerNightCents: total === undefined ? stayPricePerNight(listing, span) : total / nights,
      };
      const near = scoreNearMiss(host, {
        stay,
        guests: params.guests,
        maxPricePerNightCents: params.totalBudgetCents === undefined || limit === null ? limit : limit / nights,
        budgetPeriod: params.totalBudgetCents === undefined ? params.budgetPeriod : "total",
        budgetPeriodNights: params.totalBudgetCents === undefined ? params.budgetPeriodNights : nights,
      });
      return near && nearBudget(near) ? { ...listing, near } : null;
    })
    .filter((r): r is ResultListing & { near: NearMiss } => r !== null)
    .sort(compareNearMiss)
    .slice(0, NEAR_MISS_LIMIT);

  return { ...splitConfirmed(exact), nearMisses, ...(budgetUnknown.length ? { budgetUnknown } : {}), checkIn: params.checkIn, checkOut: params.checkOut };
}

async function fetchBlocks(ids: number[], db?: Executor): Promise<Map<number, Block[]>> {
  const q = blocksForListingsQuery(ids);
  const rows = await searchRows<{ listing_id: number; start_day: number; end_day: number }>(q, db);
  const map = new Map<number, Block[]>();
  for (const r of rows) {
    const list = map.get(r.listing_id) ?? [];
    list.push({ startDay: r.start_day, endDay: r.end_day });
    map.set(r.listing_id, list);
  }
  return map;
}

async function fetchFlexibleDays(ids: number[], db?: Executor): Promise<Map<number, number[]>> {
  const q = flexibleDaysForListingsQuery(ids);
  const rows = await searchRows<{ listing_id: number; day: number }>(q, db);
  const map = new Map<number, number[]>();
  for (const r of rows) {
    const list = map.get(r.listing_id) ?? [];
    list.push(r.day);
    map.set(r.listing_id, list);
  }
  return map;
}

async function fetchListingPhotos(ids: number[], includeGallery = false, db?: Executor) {
  const q = coverPhotosQuery(ids, includeGallery);
  const rows = await searchRows<{ listing_id: number; r2_key: string }>(q, db);
  return listingPhotoGroups(rows.map(({ listing_id, r2_key }) => ({ listingId: listing_id, key: r2_key })));
}

export interface ResultHost {
  id: string;
  name: string | null;
  image: string | null;
  profileSticker?: StickerPreferences | null;
  idChecked: boolean;
  contactable: boolean;
}

/**
 * Hosts of a page of results, by listing id. Keep identity on the server
 * until the caller applies the member visibility rule.
 */
export async function hostsForListings(ids: number[]): Promise<Map<number, ResultHost>> {
  if (ids.length === 0) return new Map();
  const q = hostsForListingsQuery(ids);
  const rows = (await getSql().unsafe(q.sql, q.binds as never[])) as unknown as
    { listing_id: number; host_id: string; name: string | null; image: string | null;
      profile_sticker: StickerPreferences | null; id_checked: boolean; contactable: boolean }[];
  return new Map(rows.map((r) => [r.listing_id, {
    id: r.host_id, name: r.name, image: r.image, profileSticker: r.profile_sticker, idChecked: r.id_checked, contactable: r.contactable,
  }]));
}

export { parseBbox } from "./bbox";


export type OpenEndedFilters = Partial<Pick<SearchParams,
  "scope" | "near" | "roomType" | "roomTypes" | "guests" | "preferences" | "pets" | "anmeldung" | "flintaOnly" | "swapActiveSince" | "includeSwapOnly">>;

export async function runOpenEndedSearch(request: HousingRequest, options: { listingId?: number; changedSince?: number; filters?: OpenEndedFilters } = {}, db?: Executor) {
  if (request.checkOut !== null) return [];
  const query = openEndedMatchQuery({ ...requestHousingFilters(request), ...options.filters, checkIn: request.checkIn,
    excludeHostId: request.seekerId, candidateListingId: options.listingId, matchChangedSince: options.changedSince, maxPricePerNightCents: null });
  const offers = await searchRows<ListingRow & Record<string, unknown>>(query, db);
  const rates = request.maxBudgetCents !== null && offers.some(offer => offer.currency !== request.currency)
    ? await exchangeRateSnapshot() : null;
  const photos = await fetchListingPhotos(offers.map(offer => offer.id), false, db);
  const matches = offers.flatMap(offer => {
    const startDay = Math.max(request.checkIn, offer.open_ended_start_day!, todayInBerlin());
    if (!request.datesFlexible && offer.open_ended_start_day! > Math.max(request.checkIn, todayInBerlin())) return [];
    if (offer.max_nights !== null) return [];
    const amounts = {
      swapOnly: offer.swap_only,
      priceNightCents: offer.price_night_cents, priceWeekCents: offer.price_week_cents, priceMonthCents: offer.price_month_cents,
      mandatoryCosts: offer.mandatory_costs, utilityStatus: offer.utility_status, utilitiesIncluded: offer.utilities_included,
      recurringMandatoryCost: offer.recurring_mandatory_cost, oneTimeMandatoryCostCents: offer.one_time_mandatory_cost_cents,
    };
    const budget = openEndedBudget(amounts, request, offer.currency, rates);
    if (budget.fit === "over" && !withinNearBudget(budget.share)) return [];
    return [ { id: offer.id, startDay, title: offer.title, currency: offer.currency, amounts,
      searchCurrency: searchCurrencyFor(offer.currency, request.currency, rates, todayInBerlin()),
      matchChangedAt: Number(offer.match_changed_at), cover: photos.get(offer.id)?.[0], coverFraming: offer.cover_framing, location: areaOf(offer.address, offer.city, offer.neighbourhood),
      minimumNights: Math.max(request.openEndedMinimumNights ?? 1, offer.min_nights ?? 1), capacityUnknown: offer.max_guests === null,
      neighbourhoodFit: neighbourhoodFit(request.areas, offer.neighbourhood, offer.city),
      budgetFit: budget.fit, budgetShare: budget.share,
      nightCents: convertIndicative(offer.price_per_night_cents, offer.currency, request.currency, rates, todayInBerlin()) ?? Infinity } ];
  });
  // What fits, then what needs a question, then what is over budget, the closest first. Cheapest first within each.
  const step = (home: typeof matches[number]) => home.budgetFit === "over" ? 2
    : home.capacityUnknown || home.neighbourhoodFit !== "preferred" || (home.budgetFit === "unknown" && request.maxBudgetCents !== null) ? 1 : 0;
  return matches.sort((a, b) => step(a) - step(b) || b.budgetShare - a.budgetShare
    || (a.nightCents === b.nightCents ? 0 : a.nightCents - b.nightCents) || a.id - b.id);
}
