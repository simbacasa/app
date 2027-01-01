import { radiusBoundaryToleranceM } from "./search-distance";
/**
 * Postgres queries backing search.
 *
 * Two passes:
 *   1. EXACT   — listings where a block fully contains the requested stay.
 *   2. RELAXED — a wider net whose results are scored in TypeScript by
 *                scoreNearMiss(). Deliberately NOT scored in SQL: the failure
 *                reasons are multi-dimensional and need per-listing arithmetic
 *                to produce human copy, which in SQL becomes an untestable
 *                wall of CASE expressions.
 *
 * The exact-match SQL must agree with isExactMatch() in ./matching.ts.
 * A test asserts they do — if you change one, change the other.
 */

import type { HomePreferences, HomeType } from "./explore-filters";
import { careGroups } from "./explore-filters";
import { noticeboardNeighbourhood } from "./noticeboard-search";
import { liveOfferSql } from "./post-discovery";
import { todayInBerlin } from "./dates";
import { GRID } from "./visibility";
import { NEAR_MISS_BUDGET_FACTOR, NEAR_MISS_WINDOW_PAD } from "./matching";

export interface SearchParams {
  checkIn: number;
  checkOut: number;
  guests: number | null;
  maxPricePerNightCents: number | null;
  /** The unit the budget was given in (only for wording near misses). */
  budgetPeriod?: import("./pricing").PricePeriod;
  budgetPeriodNights?: number;
  roomType: "whole_flat" | "shared" | null;
  roomTypes?: HomeType[];
  preferences?: HomePreferences;
  preferredNeighbourhoods?: readonly string[];
  totalBudgetCents?: number;
  flexibleDuration?: import("./flexible-search").FlexibleDuration;
  flexibleBudgetCents?: number;
  candidateListingId?: number;
  excludeHostId?: string;
  matchChangedSince?: number;
  budgetCurrency?: string;
  /** The budget is compared after the query, so its row limits would drop homes that fit. */
  allCandidates?: boolean;
  flintaOnly: boolean;
  /** Hard requirements, like FLINTA: never relaxed. */
  anmeldung: boolean;
  pets: boolean;
  /** If set, only include swap offers and searches still active on this day. */
  swapActiveSince?: number;
  /** Homes offered only as a swap. Left out unless the seeker asks for swaps or offers one. */
  includeSwapOnly?: boolean;
  scope?: { city: string; districts: string[]; country?: string; locationNames?: readonly string[] };
  /** Map viewport, when the seeker has panned to "search this area". */
  bbox: { south: number; north: number; west: number; east: number } | null;
  /** Radius search: everything within `radiusM` metres of a point. */
  near: { lat: number; lng: number; radiusM: number } | null;
}

/** The SQL side of areaPoint: a home's area centre, or for older homes the grid point that maps show. */
const areaCoordinate = (column: "l.lat" | "l.lng") => `CASE WHEN l.location_is_coarse THEN ${column} ELSE round(${column} / ${GRID}) * ${GRID} END`;
const AREA_POINT = `CASE WHEN l.location_is_coarse THEN l.location ELSE ST_MakePoint(${areaCoordinate("l.lng")}, ${areaCoordinate("l.lat")})::geography END`;

/** Columns needed to render a result card. Kept explicit to avoid SELECT *. */
const LISTING_COLUMNS = `
  l.id, l.host_id, l.title, l.description, l.address, l.neighbourhood, l.city, l.country, ${areaCoordinate("l.lat")} AS lat, ${areaCoordinate("l.lng")} AS lng,
  l.open_ended_start_day,
  CASE WHEN l.fixed_stay_cents IS NOT NULL THEN jsonb_build_object('cents', l.fixed_stay_cents, 'startDay', l.fixed_stay_start_day, 'endDay', l.fixed_stay_end_day) END AS fixed_stay_price, l.price_night_cents, l.price_week_cents, l.price_month_cents,
  l.price_per_night_cents, l.swap_only, l.currency, l.mandatory_costs, l.utility_status, l.utilities_included, l.recurring_mandatory_cost, l.one_time_mandatory_cost_cents,
  l.room_type, l.flatmate_count, l.max_guests,
  l.flinta_only, l.deposit_cents, l.anmeldung, l.pets_allowed, l.min_nights, l.max_nights,
  l.property_details->'coverFraming' AS cover_framing, l.status, l.created_at, l.updated_at, l.match_changed_at
`;

/** Builds a numbered-placeholder query ($1, $2, ...) the way Postgres wants. */
class QueryBuilder {
  private binds: unknown[] = [];
  /** Register a value and return its placeholder. */
  bind(value: unknown): string {
    this.binds.push(value);
    return `$${this.binds.length}`;
  }
  values(): unknown[] {
    return this.binds;
  }
}

/** Swap eligibility for the listing aliased as l. */
export function swapAvailableFilter(todayPlaceholder: string): string {
  return `EXISTS (
    SELECT 1 FROM users u
    WHERE u.id = l.host_id AND u.member_status = 'member' AND NOT u.is_banned AND u.id_check_status = 'verified'
  ) AND (l.swap_destination IS NOT NULL OR EXISTS (
    SELECT 1 FROM housing_requests r
    WHERE r.swap_listing_id = l.id AND r.seeker_id = l.host_id
      AND r.status = 'open' AND (r.check_out IS NULL OR r.check_out > ${todayPlaceholder})
  ))`;
}

/** Filters applied identically to both passes. FLINTA is never relaxed. */
function commonFilters(
  q: QueryBuilder,
  p: Omit<SearchParams, "checkOut">,
  budgetCents: number | null,
  guests: number | null,
): string[] {
  const clauses: string[] = [liveOfferSql(q.bind(todayInBerlin()))];
  if (!p.includeSwapOnly) clauses.push("NOT l.swap_only");
  if (p.excludeHostId) clauses.push(`l.host_id <> ${q.bind(p.excludeHostId)}`);
  if (p.candidateListingId !== undefined) clauses.push(`l.id = ${q.bind(p.candidateListingId)}`);
  if (p.matchChangedSince !== undefined) clauses.push(`l.match_changed_at >= ${q.bind(p.matchChangedSince)}`);

  if (p.scope?.city) {
    clauses.push(p.scope.locationNames
      ? `lower(trim(l.city)) = any(${q.bind(p.scope.locationNames.map(name => name.trim().toLowerCase()))}::text[])`
      : `lower(trim(l.city)) = lower(${q.bind(p.scope.city)})`);
    if (p.scope.country) clauses.push(`l.country = ${q.bind(p.scope.country)}`);
    if (p.scope.districts.length) {
      const districts = p.scope.districts.map(noticeboardNeighbourhood);
      clauses.push(`lower(trim(split_part(l.neighbourhood, ',', 1))) = ANY(${q.bind(districts)}::text[])`);
    }
  }

  if (p.budgetCurrency) clauses.push(`l.currency = ${q.bind(p.budgetCurrency)}`);
  if (guests !== null) clauses.push(`(l.max_guests IS NULL OR l.max_guests >= ${q.bind(guests)})`);

  if (budgetCents !== null) {
    clauses.push(`l.price_per_night_cents <= ${q.bind(budgetCents)}`);
  }
  if (p.roomTypes?.length) {
    clauses.push(`l.room_type = ANY(${q.bind(p.roomTypes)}::text[])`);
  } else if (p.roomType !== null) {
    clauses.push(`l.room_type = ${q.bind(p.roomType)}`);
  }
  if (p.preferences?.smokeFree) clauses.push("l.property_details->>'smoking' = 'Not allowed'");
  if (p.preferences?.furnished) clauses.push("l.furnishing = 'Furnished'");
  if (p.preferences?.utilities) clauses.push("coalesce(l.utility_status = 'included', l.utilities_included) IS TRUE");
  for (const group of careGroups(p.preferences?.care)) {
    clauses.push(`(${group.map(care => `l.property_details->'care' @> ${q.bind(JSON.stringify([care]))}::text::jsonb`).join(" OR ")})`);
  }
  if (p.preferences?.amenities.length) {
    const columns = { wifi: "wifi", workspace: "workspace", elevator: "elevator", stepFreeEntrance: "step_free_entrance",
      balcony: "balcony", bathtub: "bathtub", washer: "washer", dishwasher: "dishwasher", terrace: "terrace", garden: "garden" };
    for (const amenity of p.preferences.amenities) {
      const column = columns[amenity];
      if (column) clauses.push(`l.${column} IS TRUE`);
    }
  }
  if (p.flintaOnly) {
    // An eligibility boundary, not a preference: never relaxed, never widened.
    clauses.push("l.flinta_only = true");
  }
  // Also eligibility, not preference: a place without Anmeldung is no near
  // miss for someone who needs one.
  if (p.anmeldung) {
    clauses.push("l.anmeldung = true");
  }
  if (p.pets) {
    clauses.push("l.pets_allowed = true");
  }
  if (p.swapActiveSince !== undefined) {
    clauses.push(swapAvailableFilter(q.bind(p.swapActiveSince)));
  }
  if (p.near) {
    // Use the same inclusive spherical distance as the application filters.
    clauses.push(
      `ST_DWithin(${AREA_POINT}, ST_MakePoint(${q.bind(p.near.lng)}, ${q.bind(p.near.lat)})::geography, ${q.bind(p.near.radiusM + radiusBoundaryToleranceM)}, false)`,
    );
  } else if (p.bbox) {
    // Map viewport: a rectangle, not a radius.
    clauses.push(
      `ST_Intersects(${AREA_POINT}, ST_MakeEnvelope(${q.bind(p.bbox.west)}, ${q.bind(p.bbox.south)}, ${q.bind(p.bbox.east)}, ${q.bind(p.bbox.north)}, 4326)::geography)`,
    );
  }
  return clauses;
}

/**
 * Exact matches: some availability block fully contains [checkIn, checkOut),
 * and the host accepts a stay of that many nights.
 */
export function exactMatchQuery(p: SearchParams): { sql: string; binds: unknown[] } {
  const nights = p.checkOut - p.checkIn;
  const q = new QueryBuilder();
  // The stored rate counts a month as 30 nights, but a real 31-night month
  // costs less a night: look a little wider here, and let runSearch check
  // each place's actual price for the dates.
  const budgetCut = p.maxPricePerNightCents === null ? null : Math.ceil(p.maxPricePerNightCents * 31 / 30);
  const clauses = commonFilters(q, p, budgetCut, p.guests);

  const nightsA = q.bind(nights);
  const nightsB = q.bind(nights);
  const checkIn = q.bind(p.checkIn);
  const checkOut = q.bind(p.checkOut);
  const today = q.bind(todayInBerlin());

  const sql = `
    SELECT ${LISTING_COLUMNS}
    FROM listings l
    WHERE ${clauses.join("\n      AND ")}
      AND (l.fixed_stay_cents IS NULL OR (l.fixed_stay_start_day = ${checkIn}
        AND l.fixed_stay_end_day = ${checkOut}))
      AND ${nightsA} >= COALESCE(l.min_nights, 1)
      AND ${nightsB} <= COALESCE(l.max_nights, 100000000)
      AND (l.open_ended_start_day <= ${checkIn} OR EXISTS (
        SELECT 1 FROM availability_blocks b
        WHERE b.listing_id = l.id
          AND b.start_day <= ${checkIn}
          AND b.end_day   >= ${checkOut}
          AND b.end_day   >  ${today}
      ))
    ORDER BY l.price_per_night_cents ASC, l.id ASC
    ${p.matchChangedSince === undefined && !p.allCandidates ? "LIMIT 100" : ""}
  `;
  return { sql, binds: q.values() };
}

/**
 * Relaxed net for near-misses: any listing with availability anywhere near the
 * requested dates and some flexibility in the budget. Capacity and the
 * requested length remain eligibility requirements. Excludes ids already returned as exact matches.
 */
export function relaxedQuery(
  p: SearchParams,
  excludeIds: number[],
): { sql: string; binds: unknown[] } {
  const budget =
    p.maxPricePerNightCents === null
      ? null
      : Math.round(p.maxPricePerNightCents * NEAR_MISS_BUDGET_FACTOR);

  const q = new QueryBuilder();
  const clauses = commonFilters(q, p, budget, p.guests);
  const nights = q.bind(p.checkOut - p.checkIn);
  clauses.push(`(l.min_nights IS NULL OR l.min_nights <= ${nights})`);
  clauses.push(`(l.max_nights IS NULL OR l.max_nights >= ${nights})`);

  const exclusion =
    excludeIds.length > 0 ? `AND l.id <> ALL(${q.bind(excludeIds)})` : "";
  const from = q.bind(Math.max(todayInBerlin(), p.checkIn - NEAR_MISS_WINDOW_PAD));
  const to = q.bind(p.checkOut + NEAR_MISS_WINDOW_PAD);

  const sql = `
    SELECT ${LISTING_COLUMNS}
    FROM listings l
    WHERE ${clauses.join("\n      AND ")}
      AND (l.fixed_stay_cents IS NULL OR (l.fixed_stay_start_day = ${q.bind(p.checkIn)}
        AND l.fixed_stay_end_day = ${q.bind(p.checkOut)}))
      ${exclusion}
      AND (l.open_ended_start_day < ${to} OR EXISTS (
        SELECT 1 FROM availability_blocks b
        WHERE b.listing_id = l.id
          AND b.end_day   > ${from}
          AND b.start_day < ${to}
      ))
    ${p.allCandidates ? "" : "LIMIT 200"}
  `;
  return { sql, binds: q.values() };
}

/** Candidate offers overlap the window. Duration and continuous availability are checked per offer. */
export function flexibleMatchQuery(p: SearchParams): { sql: string; binds: unknown[] } {
  const q = new QueryBuilder();
  const filters = commonFilters(q, { ...p, budgetCurrency: undefined }, null, p.guests);
  const start = q.bind(p.checkIn);
  const end = q.bind(p.checkOut);
  const sql = `SELECT ${LISTING_COLUMNS} FROM listings l
    WHERE ${filters.join(" AND ")}
      AND (l.open_ended_start_day < ${end} OR EXISTS (SELECT 1 FROM availability_blocks b WHERE b.listing_id = l.id
        AND b.start_day < ${end} AND b.end_day > ${start}))`;
  return { sql, binds: q.values() };
}

export function openEndedMatchQuery(p: Omit<SearchParams, "checkOut">) {
  const q = new QueryBuilder();
  const filters = commonFilters(q, { ...p, budgetCurrency: undefined }, null, p.guests);
  return { sql: `SELECT ${LISTING_COLUMNS} FROM listings l WHERE ${filters.join(" AND ")}
    AND l.open_ended_start_day IS NOT NULL AND l.fixed_stay_cents IS NULL`, binds: q.values() };
}

/** Availability blocks for a set of listings, in one query (never N+1). */
export function blocksForListingsQuery(ids: number[]): { sql: string; binds: unknown[] } {
  return {
    sql: `SELECT listing_id, start_day, end_day
          FROM availability_blocks
          WHERE listing_id = ANY($1) AND end_day > $2
          ORDER BY listing_id, start_day`,
    binds: [ids, todayInBerlin()],
  };
}

/** Flexible days for a set of listings, in one query. */
export function flexibleDaysForListingsQuery(ids: number[]): { sql: string; binds: unknown[] } {
  return {
    sql: `SELECT listing_id, day FROM flexible_days WHERE listing_id = ANY($1)`,
    binds: [ids],
  };
}

/**
 * Who shares each listing, for the small host line on result cards. Members
 * only: the caller decides whether to run it at all. Name, portrait, sticker preferences and contact status.
 */
export function hostsForListingsQuery(ids: number[]): { sql: string; binds: unknown[] } {
  return {
    sql: `SELECT l.id AS listing_id, u.id AS host_id, u.name, u.image, u.profile_sticker,
                 u.id_check_status = 'verified' AS id_checked,
                 coalesce(u.telegram_handle, '') <> '' AS contactable
          FROM listings l JOIN users u ON u.id = l.host_id
          WHERE l.id = ANY($1)`,
    binds: [ids],
  };
}

/** Cover or gallery for each result, in a single ordered query. */
export function coverPhotosQuery(ids: number[], includeGallery = false): { sql: string; binds: unknown[] } {
  return {
    sql: `SELECT listing_id, r2_key FROM listing_photos
          WHERE listing_id = ANY($1)${includeGallery ? "" : " AND sort_order = 0"}
          ORDER BY listing_id, sort_order, id`,
    binds: [ids],
  };
}
