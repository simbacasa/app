import { listingPhotoGroups } from "./listing-photo-groups";
/**
 * The search service: runs both passes and assembles the results page.
 *
 * Query budget matters — D1's free tier allows 50 queries per Worker
 * invocation — so everything is batched. A search costs 6 queries regardless
 * of how many listings come back, never one per listing.
 */
import { getSql } from "@/db";
import {
  exactMatchQuery, relaxedQuery, blocksForListingsQuery,
  flexibleDaysForListingsQuery, coverPhotosQuery, hostsForListingsQuery, type SearchParams,
} from "./search-query";
import {
  scoreNearMiss, compareNearMiss, countFlexibleNights, NEAR_MISS_LIMIT,
  type Block, type NearMiss, type HostTerms,
} from "./matching";
import { todayInBerlin } from "./dates";
import { quoteForStay, stayPricePerNight, type FixedStayPrice } from "./pricing";
import { areaOf } from "./visibility";

import type { CoverFraming } from "./property-details";

interface ListingRow {
  id: number;
  host_id: string;
  title: string;
  description: string | null;
  address: string;
  neighbourhood: string | null;
  city: string;
  lat: number;
  lng: number;
  fixed_stay_price: FixedStayPrice | null;
  price_night_cents: number | null;
  price_week_cents: number | null;
  price_month_cents: number | null;
  price_per_night_cents: number;
  room_type: "whole_flat" | "shared";
  flatmate_count: number | null;
  max_guests: number | null;
  flinta_only: boolean;
  anmeldung: boolean;
  pets_allowed: boolean;
  deposit_cents: number;
  currency: string;
  min_nights: number | null;
  max_nights: number | null;
  status: string;
  cover_framing?: CoverFraming | null;
  created_at: number;
  updated_at: number;
  match_changed_at: number;
}

export interface ResultListing {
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
  /** When it was posted (ms since epoch): the date stamp on its photo. */
  createdAt: number;
  matchChangedAt?: number;
}

export interface SearchResults {
  exact: ResultListing[];
  nearMisses: (ResultListing & { near: NearMiss })[];
  /** Check-in as searched, after clamping to today. */
  checkIn: number;
  checkOut: number;
}

export async function runSearch(raw: SearchParams & { swapOnly?: boolean; includeGallery?: boolean }): Promise<SearchResults> {
  // Never search the past: a block that has expired must not match.
  const today = todayInBerlin();
  const params: SearchParams = {
    ...raw,
    checkIn: Math.max(raw.checkIn, today),
    swapActiveSince: raw.swapOnly ? today : undefined,
  };
  if (params.checkOut <= params.checkIn) {
    return { exact: [], nearMisses: [], checkIn: params.checkIn, checkOut: params.checkOut };
  }

  const sql = getSql();
  const stay = { checkIn: params.checkIn, checkOut: params.checkOut };

  // 1. exact matches
  const exactQ = exactMatchQuery(params);
  const exactRows = (await sql.unsafe(exactQ.sql, exactQ.binds as never[])) as unknown as ListingRow[];

  // 2. relaxed net for near-misses, excluding what already matched
  const relaxedQ = relaxedQuery(params, exactRows.map((r) => r.id));
  const relaxedRows = (await sql.unsafe(relaxedQ.sql, relaxedQ.binds as never[])) as unknown as ListingRow[];

  const allIds = [...exactRows, ...relaxedRows].map((r) => r.id);
  if (allIds.length === 0) {
    return { exact: [], nearMisses: [], checkIn: params.checkIn, checkOut: params.checkOut };
  }

  // 3-5. batched lookups: blocks, flexible days, cover photos
  const [blocksByListing, flexByListing, photoByListing] = await Promise.all([
    fetchBlocks(allIds),
    fetchFlexibleDays(allIds),
    fetchListingPhotos(allIds, raw.includeGallery),
  ]);

  const toResult = (row: ListingRow): ResultListing => ({
    id: row.id,
    title: row.title,
    area: areaOf(row.address, row.city, row.neighbourhood),
    description: row.description,
    lat: row.lat,
    lng: row.lng,
    fixedStayPrice: row.fixed_stay_price,
    priceNightCents: row.price_night_cents,
    priceWeekCents: row.price_week_cents,
    priceMonthCents: row.price_month_cents,
    pricePerNightCents: row.price_per_night_cents,
    currency: row.currency,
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
  const quotedTotal = (l: ResultListing) => l.fixedStayPrice?.cents ?? quoteForStay(l, span)?.totalCents;
  const withinBudget = (l: ResultListing) => {
    if (params.totalBudgetCents !== undefined) {
      const total = quotedTotal(l);
      return total !== undefined && total <= params.totalBudgetCents;
    }
    return budget === null || stayPricePerNight(l, span) <= budget;
  };
  const exactAll = exactRows.map(toResult);
  const exact = exactAll.filter(withinBudget);
  const overBudget = exactAll.filter((l) => !withinBudget(l));

  const nearMisses = [...overBudget, ...relaxedRows.map(toResult)]
    .map((listing) => {
      const nights = span.checkOut - span.checkIn;
      const total = params.totalBudgetCents !== undefined ? quotedTotal(listing) : undefined;
      const host: HostTerms = {
        blocks: listing.blocks,
        minNights: listing.minNights,
        maxNights: listing.maxNights,
        maxGuests: listing.maxGuests,
        pricePerNightCents: total === undefined ? stayPricePerNight(listing, span) : total / nights,
      };
      const near = scoreNearMiss(host, {
        stay,
        guests: params.guests,
        maxPricePerNightCents: params.totalBudgetCents === undefined ? budget : params.totalBudgetCents / nights,
        budgetPeriod: params.totalBudgetCents === undefined ? params.budgetPeriod : "total",
        budgetPeriodNights: params.totalBudgetCents === undefined ? params.budgetPeriodNights : nights,
      });
      return near ? { ...listing, near } : null;
    })
    .filter((r): r is ResultListing & { near: NearMiss } => r !== null)
    .sort(compareNearMiss)
    .slice(0, NEAR_MISS_LIMIT);

  return { exact, nearMisses, checkIn: params.checkIn, checkOut: params.checkOut };
}

async function fetchBlocks(ids: number[]): Promise<Map<number, Block[]>> {
  const q = blocksForListingsQuery(ids);
  const rows = (await getSql().unsafe(q.sql, q.binds as never[])) as unknown as
    { listing_id: number; start_day: number; end_day: number }[];
  const map = new Map<number, Block[]>();
  for (const r of rows) {
    const list = map.get(r.listing_id) ?? [];
    list.push({ startDay: r.start_day, endDay: r.end_day });
    map.set(r.listing_id, list);
  }
  return map;
}

async function fetchFlexibleDays(ids: number[]): Promise<Map<number, number[]>> {
  const q = flexibleDaysForListingsQuery(ids);
  const rows = (await getSql().unsafe(q.sql, q.binds as never[])) as unknown as
    { listing_id: number; day: number }[];
  const map = new Map<number, number[]>();
  for (const r of rows) {
    const list = map.get(r.listing_id) ?? [];
    list.push(r.day);
    map.set(r.listing_id, list);
  }
  return map;
}

async function fetchListingPhotos(ids: number[], includeGallery = false) {
  const q = coverPhotosQuery(ids, includeGallery);
  const rows = (await getSql().unsafe(q.sql, q.binds as never[])) as unknown as
    { listing_id: number; r2_key: string }[];
  return listingPhotoGroups(rows.map(({ listing_id, r2_key }) => ({ listingId: listing_id, key: r2_key })));
}

export interface ResultHost {
  id: string;
  name: string | null;
  image: string | null;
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
      id_checked: boolean; contactable: boolean }[];
  return new Map(rows.map((r) => [r.listing_id, {
    id: r.host_id, name: r.name, image: r.image, idChecked: r.id_checked, contactable: r.contactable,
  }]));
}

export { parseBbox } from "./bbox";
