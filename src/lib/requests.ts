import { recordSearchAlertChoice } from "./search-alert-consent";
import { searchAlertFields } from "./search-alert-settings";
import { SuspendedPostError } from "./post-moderation-policy";
import { approvedPostOwner, liveSearchFilter } from "./post-discovery";
import { homeTypeCopy } from "@/lib/home-type-copy";
/**
 * Housing requests: reads, writes, and turning a request into a search.
 *
 * A request is matched against listings with the same engine seekers use on
 * /search, so "places that fit your request" and a manual search for the same
 * dates can never disagree.
 */
import { eq, ne, and, desc, getTableColumns, inArray, sql } from "drizzle-orm";
import { getDb } from "@/db";
import { housingRequestPeriods, housingRequests, listings, users } from "@/db/schema";
import { normaliseRequestPeriods, requestPeriods } from "./request-periods";
import { todayInBerlin, toDayNumber } from "./dates";
import { budgetPerNight, nightsPerPeriod, totalBudgetForStay, type BudgetPeriod, type StaySpan } from "./pricing";
import { mergeBlocks, removeBookedNights } from "./blocks";
import type { Block } from "./matching";
import { currencyFor } from "./currency";
import type { RequestInput } from "./validation";
import type { SearchParams } from "./search-query";
import type { Executor } from "./post-limits";
import { isOwnPublishedListing, SwapListingError } from "./swap";

export type HousingRequest = typeof housingRequests.$inferSelect;
export type RequestStatus = HousingRequest["status"];

/** Treat elapsed searches as expired even before the daily cleanup. */
export function effectiveStatus(r: Pick<HousingRequest, "status" | "checkOut">,
  today: number = todayInBerlin()): RequestStatus {
  if ((r.status === "open" || r.status === "paused") && r.checkOut !== null && r.checkOut <= today) return "expired";
  return r.status;
}

/** How far from a city's centre a request looks for places. */
export const SEARCH_RADIUS_M = 25_000;

/** The search a request stands for. Hard needs become hard filters. */
export function requestToSearch(r: HousingRequest): SearchParams {
  if (r.checkOut === null) throw new Error("Open-ended searches do not have a dated search interval.");
  const stay = { checkIn: r.checkIn, checkOut: r.checkOut };
  return { ...requestHousingFilters(r),
    flexibleDuration: r.flexibleDuration ?? undefined,
    flexibleBudgetCents: r.flexibleDuration ? r.maxBudgetCents ?? undefined : undefined,
    checkIn: r.checkIn,
    checkOut: r.checkOut,
    guests: r.guests,
    maxPricePerNightCents: r.budgetPeriod === "total" ? null : budgetPerNightCents(r.maxBudgetCents, r.budgetPeriod, stay),
    budgetPeriod: r.budgetPeriod === "total" ? undefined : r.budgetPeriod ?? undefined,
    budgetPeriodNights: r.budgetPeriod && r.budgetPeriod !== "total" ? nightsPerPeriod(r.budgetPeriod, stay) : undefined,
    totalBudgetCents: stay ? totalBudgetForStay(r, stay) : undefined,
    budgetCurrency: r.maxBudgetCents !== null ? r.currency : undefined,
  };
}

export function requestHousingFilters(r: HousingRequest): Omit<SearchParams, "checkIn" | "checkOut" | "maxPricePerNightCents"> {
  return {
    guests: r.guests,
    roomType: r.roomType === "either" ? null : r.roomType,
    flintaOnly: r.flintaOnly,
    anmeldung: r.needsAnmeldung,
    preferences: { furnished: false, utilities: false, amenities: r.preferredAmenities ?? [] },
    preferredNeighbourhoods: r.areas,
    pets: r.withPets,
    bbox: null,
    // Around the city's centre: near enough to commute, across city limits.
    near: { lat: r.cityLat, lng: r.cityLng, radiusM: SEARCH_RADIUS_M },
  };
}

/**
 * A budget for one period as a nightly amount, the same way the home search
 * does it (pricing.ts): with the request's dates a month is the calendar
 * month(s) of the stay, 28 to 31 nights; without them, 30.
 */
export function budgetPerNightCents(cents: number | null, period: BudgetPeriod | null,
  stay?: StaySpan): number | null {
  if (cents === null || period === null) return null;
  if (period === "total") return stay && stay.checkOut > stay.checkIn ? cents / (stay.checkOut - stay.checkIn) : null;
  return budgetPerNight(cents, period, stay);
}

function readPeriods(kind: "requested" | "covered", today?: number) {
  return sql<Block[]>`(
    SELECT COALESCE(jsonb_agg(jsonb_build_object(
      'startDay', p.start_day, 'endDay', p.end_day) ORDER BY p.ordinal), '[]'::jsonb)
    FROM ${housingRequestPeriods} p WHERE p.request_id = ${housingRequests.id} AND p.kind = ${kind}
    ${today === undefined ? sql`` : sql`AND p.end_day > ${today}`}
  )`;
}

export const requestFields = {
  ...getTableColumns(housingRequests),
  requestedPeriods: readPeriods("requested").as("requested_periods"),
  coveredPeriods: readPeriods("covered").as("covered_periods"),
};

function discoveryRequestFields() {
  return {
    ...requestFields,
    shareOnTelegram: sql<boolean>`false`,
    matchNotificationMode: sql<"off">`'off'`,
    matchNotificationSince: sql<null>`null`,
    matchNotificationTransport: sql<null>`null`,
    requestedPeriods: readPeriods("requested", todayInBerlin()).as("requested_periods"),
  };
}

export async function getRequest(id: number, db: Executor = getDb()): Promise<HousingRequest | null> {
  const rows = await db.select(requestFields).from(housingRequests)
    .where(eq(housingRequests.id, id)).limit(1);
  return rows[0] ?? null;
}

/** Whether a request is live right now (open, dates not passed). */
export function isActiveRequest(r: Pick<HousingRequest, "status" | "checkOut">): boolean {
  return effectiveStatus(r) === "open";
}

function liveMemberSearch() {
  return liveSearchFilter();
}

export async function listMemberSearchLocations() {
  return getDb().selectDistinct({ city: housingRequests.city, areas: housingRequests.areas })
    .from(housingRequests).innerJoin(users, eq(users.id, housingRequests.seekerId))
    .where(liveMemberSearch());
}

/** Open searches shared by active members, newest first. */
export async function listMemberSearches(recent?: { location: string; limit?: number; country?: string; names?: readonly string[] }) {
  const location = recent?.location ?? "";
  const filter = recent?.names ? inArray(sql`lower(${housingRequests.city})`, recent.names.map(name => name.toLowerCase()))
    : location.startsWith("city:") ? sql`lower(${housingRequests.city}) = lower(${location.slice(5)})`
    : location.startsWith("area:") ? sql`${location.slice(5)} = ANY(${housingRequests.areas})` : undefined;
  const query = getDb().select({
    request: {
      ...discoveryRequestFields(),
      swapListingId: sql<number | null>`(
        select ${listings.id} from ${listings}
        where ${listings.id} = ${housingRequests.swapListingId}
          and ${listings.hostId} = ${housingRequests.seekerId}
          and ${listings.status} = 'published'
      )`,
    },
    member: { id: users.id, name: users.name, image: users.image, profileSticker: users.profileSticker,
      idChecked: sql<boolean>`(${users.idCheckStatus} = 'verified')`,
      contactable: sql<boolean>`coalesce(${users.telegramHandle}, '') <> ''` },
  }).from(housingRequests).innerJoin(users, eq(users.id, housingRequests.seekerId))
    .where(and(liveMemberSearch(), filter, recent?.country ? eq(housingRequests.country, recent.country) : undefined))
    .orderBy(desc(recent ? housingRequests.createdAt : housingRequests.updatedAt), desc(housingRequests.id));
  return recent?.limit === undefined ? query : query.limit(recent.limit);
}

async function readActiveSearch(id: number, db: Executor, eligibility: ReturnType<typeof liveSearchFilter>): Promise<HousingRequest | null> {
  const [row] = await db.select({ request: discoveryRequestFields() }).from(housingRequests)
    .innerJoin(users, eq(users.id, housingRequests.seekerId))
    .where(and(eq(housingRequests.id, id), eligibility)).limit(1);
  return row?.request ?? null;
}

export function getActiveMemberSearch(id: number, db: Executor = getDb()) {
  return readActiveSearch(id, db, liveSearchFilter());
}

/** Preserve existing member-only direct links without distributing the post. */
export function getActiveSearchForDetail(id: number) {
  return readActiveSearch(id, getDb(), liveSearchFilter(undefined, approvedPostOwner()));
}

export const REQUEST_ROOM_LABEL = {
  either: homeTypeCopy.en.options.either,
  whole_flat: homeTypeCopy.en.options.whole_flat,
  shared: homeTypeCopy.en.options.shared,
} as const;

/** A seeker's own requests, newest first. */
export async function getRequestsBySeeker(seekerId: string): Promise<HousingRequest[]> {
  return getDb().select(requestFields).from(housingRequests)
    .where(eq(housingRequests.seekerId, seekerId))
    .orderBy(desc(housingRequests.updatedAt));
}

/** The columns a request's form fills in. */
function requestValues(input: RequestInput) {
  const ranges = normaliseRequestPeriods(input);
  const last = ranges[ranges.length - 1];
  return {
    allowPublicSharing: input.allowPublicSharing,
    city: input.city,
    country: input.country,
    cityLat: input.cityLat,
    cityLng: input.cityLng,
    currency: input.currency ?? currencyFor(input.country),
    areas: input.areas,
    note: input.note,
    // Keep an actual interval in the legacy fields. Its end also drives expiry.
    checkIn: last?.startDay ?? toDayNumber(input.checkIn),
    checkOut: last?.endDay ?? null,
    openEndedMinimumNights: input.checkOut === null ? input.openEndedMinimumNights ?? null : null,
    requestedPeriods: ranges.length > 1 ? ranges : null,
    datesFlexible: Boolean(input.flexibleDuration) || input.datesFlexible,
    flexibleDuration: input.flexibleDuration ?? null,
    roomType: input.roomType,
    guests: input.guests,
    withChildren: input.withChildren,
    withPets: input.withPets,
    // The period is only stored alongside an amount; the schema enforces the pair.
    maxBudgetCents: input.maxBudgetCents,
    budgetPeriod: input.maxBudgetCents === null ? null : input.budgetPeriod,
    budgetStartDay: input.maxBudgetCents !== null && input.budgetPeriod === "total" ? last?.startDay ?? null : null,
    budgetEndDay: input.maxBudgetCents !== null && input.budgetPeriod === "total" ? last?.endDay ?? null : null,
    needsAnmeldung: input.needsAnmeldung,
    preferredAmenities: input.preferredAmenities && [...new Set(input.preferredAmenities)],
    flintaOnly: input.flintaOnly,
    swapListingId: input.swapListingId,
  };
}

/** A swap can only offer the seeker's own published place. */
async function checkSwap(input: RequestInput, seekerId: string, db: Executor) {
  if (input.swapListingId !== null && !(await isOwnPublishedListing(input.swapListingId, seekerId, db))) {
    throw new SwapListingError();
  }
}

export async function saveRequest(
  input: RequestInput, seekerId: string, db: Executor = getDb(),
): Promise<number> {
  await checkSwap(input, seekerId, db);
  const now = Date.now();
  const inserted = await db.insert(housingRequests).values({
    seekerId,
    ...requestValues(input),
    status: "open",
    ...searchAlertFields(input.matchNotificationMode ?? "off", input.matchNotificationTransport ?? null, now),
    createdAt: now,
    updatedAt: now,
  }).returning({ id: housingRequests.id, mode: housingRequests.matchNotificationMode, transport: housingRequests.matchNotificationTransport });
  const [{ id, mode, transport }] = inserted;
  if (mode !== "off") await recordSearchAlertChoice(db, { memberId: seekerId, requestId: id, mode, transport, source: "settings" });
  return id;
}

/** Edit a seeker's own request. Saving new dates reopens it. */
export async function updateRequest(
  id: number, input: RequestInput, seekerId: string, db: Executor = getDb(),
): Promise<boolean> {
  await checkSwap(input, seekerId, db);
  const current = await getRequest(id, db);
  if (!current || current.seekerId !== seekerId) return false;
  if (current.status === "hidden") throw new SuspendedPostError();
  const requested = normaliseRequestPeriods(input);
  if (!current.flexibleDuration && (current.coveredPeriods ?? []).some(covered => requested.some(period =>
    period.startDay < covered.endDay && covered.startDay < period.endDay))) {
    throw new SearchPeriodError("Restore covered dates before adding them to your open periods.");
  }
  const values = requestValues(input);
  const alertsChanged = Boolean(input.matchNotificationMode &&
    (input.matchNotificationMode !== current.matchNotificationMode || (input.matchNotificationTransport ?? null) !== current.matchNotificationTransport));
  const updated = await db.update(housingRequests)
    .set({ ...values, ...(current.flexibleDuration ? { coveredPeriods: null } : {}),
      ...(alertsChanged ? searchAlertFields(input.matchNotificationMode!, input.matchNotificationTransport ?? null) : {}),
      currency: input.currency ?? current.currency, status: "open", updatedAt: Date.now(),
      availabilityConfirmedAt: sql`case
        when ${housingRequests.checkIn} <> ${values.checkIn} or ${housingRequests.checkOut} is distinct from ${values.checkOut}
          or ${housingRequests.openEndedMinimumNights} is distinct from ${values.openEndedMinimumNights}
          or ${housingRequests.requestedPeriods} is distinct from ${values.requestedPeriods ? JSON.stringify(values.requestedPeriods) : null}::jsonb
          or ${housingRequests.flexibleDuration} is distinct from ${values.flexibleDuration ? JSON.stringify(values.flexibleDuration) : null}::jsonb
          or ${housingRequests.datesFlexible} <> ${values.datesFlexible}
        then now() else ${housingRequests.availabilityConfirmedAt} end`,
    })
    .where(and(eq(housingRequests.id, id), eq(housingRequests.seekerId, seekerId)))
    .returning({ mode: housingRequests.matchNotificationMode, transport: housingRequests.matchNotificationTransport });
  if (alertsChanged && updated[0]) await recordSearchAlertChoice(db, { memberId: seekerId, requestId: id, ...updated[0], source: "settings" });
  return updated.length > 0;
}

/** Delete a seeker's own request for good. */
export async function deleteRequest(id: number, seekerId: string): Promise<boolean> {
  const deleted = await getDb().delete(housingRequests)
    .where(and(eq(housingRequests.id, id), eq(housingRequests.seekerId, seekerId)))
    .returning({ id: housingRequests.id });
  return deleted.length > 0;
}

export async function setRequestStatus(
  id: number, seekerId: string, status: "open" | "found" | "closed" | "paused",
  db: Executor = getDb(),
) {
  const [updated] = await db.update(housingRequests)
    .set({ status, updatedAt: Date.now() })
    .where(and(eq(housingRequests.id, id), eq(housingRequests.seekerId, seekerId), ne(housingRequests.status, "hidden")))
    .returning({ id: housingRequests.id });
  if (!updated) throw new SuspendedPostError();
}

export class SearchPeriodError extends Error {}

/** Caller holds the post-owner lock, including for restores that may reopen a search. */
export async function changeSearchPeriod(
  id: number, seekerId: string, operation: "cover" | "cover_all" | "restore", period: Block | null, db: Executor,
) {
  const request = await getRequest(id, db);
  if (!request || request.seekerId !== seekerId) throw new SearchPeriodError("Search not found.");
  if (request.status === "hidden") throw new SuspendedPostError();
  const today = todayInBerlin();
  if (request.checkOut === null) {
    if (operation !== "cover_all" || !isActiveRequest(request)) throw new SearchPeriodError("Complete the open-ended search or edit its start date.");
    await db.update(housingRequests).set({ status: "found", updatedAt: Date.now() })
      .where(and(eq(housingRequests.id, id), eq(housingRequests.seekerId, seekerId)));
    return { complete: true };
  }
  const open = requestPeriods(request).filter(block => block.endDay > today);
  const covered = request.coveredPeriods ?? [];
  if (operation !== "restore" && !isActiveRequest(request)) {
    throw new SearchPeriodError("This search has no active dates to cover.");
  }
  if (request.flexibleDuration && operation === "cover") {
    throw new SearchPeriodError("Mark the whole search as found or edit your flexible dates.");
  }
  if (operation === "cover" && (!period || !open.some(block =>
    block.startDay <= period.startDay && block.endDay >= period.endDay))) {
    throw new SearchPeriodError("Choose dates inside one of the open periods.");
  }
  if (operation === "restore" && (!period || !covered.some(block =>
    block.startDay === period.startDay && block.endDay === period.endDay))) {
    throw new SearchPeriodError("That arrangement has already been restored or changed.");
  }
  if (operation === "restore" && period!.endDay <= today) throw new SearchPeriodError("Those dates have passed.");
  const remaining = operation === "cover_all" ? [] : operation === "cover"
    ? removeBookedNights(open, period!) : mergeBlocks([...open, period!]);
  const active = remaining.some(block => block.endDay > today);
  const last = remaining.at(-1);
  await db.update(housingRequests).set({
    requestedPeriods: remaining,
    coveredPeriods: operation === "cover_all" ? [...covered, ...open] : operation === "cover"
      ? [...covered, period!] : covered.filter(block => block.startDay !== period!.startDay || block.endDay !== period!.endDay),
    checkIn: last?.startDay ?? request.checkIn,
    checkOut: last?.endDay ?? request.checkOut,
    status: active ? "open" : "found",
    updatedAt: Date.now(),
  }).where(and(eq(housingRequests.id, id), eq(housingRequests.seekerId, seekerId)));
  return { complete: !active };
}
