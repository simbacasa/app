import { redactAddressLabelsAndCoordinates, removeAddressExcerpts } from "./property-address";
import { normaliseRequestPeriods, requestPeriods } from "./request-periods";
import { mergeBlocks, pruneFlexibleDays } from "./blocks";
import { toDayNumber } from "./dates";
import type { FullListing } from "./listings";
import type { HousingRequest } from "./requests";
import type { ListingInput, RequestInput } from "./validation";

const equal = (left: unknown, right: unknown) => JSON.stringify(left) === JSON.stringify(right);

export function priceIsUnchangedOrLower(before: number | null, after: number | null) {
  return before === after || (before !== null && after !== null && after < before);
}

/**
 * Old text prepared like the new text: the same address rules, and the exact addresses found in the
 * new text removed. A correction is then measured on what the member changed, not on what was removed.
 */
export function comparableCopy<T extends string | null>(value: T, addresses: string[] = []): T {
  return (value === null ? null : removeAddressExcerpts(redactAddressLabelsAndCoordinates(value), addresses)) as T;
}

/** Permit a small contiguous correction, including correcting typos and punctuation. */
export function limitedTextCorrection(before: string | null, after: string | null) {
  if ((before ?? "") === (after ?? "")) return true;
  const old = before ?? "";
  const next = after ?? "";
  if (!old || !next) return false;
  let start = 0;
  while (start < old.length && start < next.length && old[start] === next[start]) start++;
  let tail = 0;
  while (tail < old.length - start && tail < next.length - start
    && old[old.length - 1 - tail] === next[next.length - 1 - tail]) tail++;
  const changed = Math.max(old.length, next.length) - start - tail;
  return changed <= Math.min(24, Math.max(2, Math.floor(old.length / 5)));
}

export function offerCorrection(before: FullListing, after: ListingInput, addresses: string[] = []): boolean {
  if ((before.fixedStayPrice?.cents ?? null) !== (after.fixedStayCents ?? null)) return false;
  const blocks = mergeBlocks(after.blocks.map((block) => ({ startDay: toDayNumber(block.start), endDay: toDayNumber(block.end) })));
  const flex = pruneFlexibleDays(after.flexibleDays.map(toDayNumber), blocks).sort((a, b) => a - b);
  const copy = before.correctionBaseline ?? before;
  const publicCopy = (value: string | null) => comparableCopy(value, addresses);
  return before.city.toLowerCase() === after.publicLocation.city.toLowerCase()
    && before.country === after.publicLocation.country
    && (before.neighbourhood ?? "").toLowerCase() === (after.publicLocation.neighbourhood ?? "").toLowerCase()
    && before.roomType === after.roomType && before.flatmateCount === after.flatmateCount
    && before.maxGuests === after.maxGuests && before.flintaOnly === after.flintaOnly
    && (after.oneTimeMandatoryCostCents === undefined || (before.oneTimeMandatoryCostCents ?? null) === after.oneTimeMandatoryCostCents)
    && (after.recurringMandatoryCost === undefined || equal(before.recurringMandatoryCost ?? null, after.recurringMandatoryCost))
    && before.depositCents === after.depositCents && before.anmeldung === (after.anmeldung && before.country === "DE")
    && before.petsAllowed === after.petsAllowed && before.minNights === after.minNights && before.maxNights === after.maxNights
    && publicCopy(before.swapDestination) === (after.swapDestination ?? null)
    && (before.openEndedStartDay ?? null) === (after.openEndedStart ? toDayNumber(after.openEndedStart) : null)
    && equal(before.blocks, blocks) && equal(before.flexibleDays, flex) && equal(before.photoKeys, after.photoKeys)
    && priceIsUnchangedOrLower(before.priceNightCents, after.priceNightCents)
    && priceIsUnchangedOrLower(before.priceWeekCents, after.priceWeekCents)
    && priceIsUnchangedOrLower(before.priceMonthCents, after.priceMonthCents)
    && limitedTextCorrection(publicCopy(copy.title), after.title)
    && limitedTextCorrection(publicCopy(copy.description), after.description ?? null)
    && limitedTextCorrection(publicCopy(copy.summary), after.summary ?? null);
}

export function searchCorrection(before: HousingRequest, after: RequestInput, addresses: string[] = []): boolean {
  return before.city === after.city && before.country === after.country
    && before.cityLat === after.cityLat && before.cityLng === after.cityLng
    && equal(requestPeriods(before), normaliseRequestPeriods(after))
    && (before.checkOut === null) === (after.checkOut === null)
    && (before.openEndedMinimumNights ?? null) === (after.openEndedMinimumNights ?? null)
    && (after.checkOut !== null || before.checkIn === toDayNumber(after.checkIn))
    && equal(before.flexibleDuration ?? null, after.flexibleDuration ?? null)
    && before.datesFlexible === after.datesFlexible && equal([...before.areas].sort(), [...after.areas].sort())
    && before.roomType === after.roomType && before.guests === after.guests
    && before.withChildren === after.withChildren && before.withPets === after.withPets
    && equal([...(before.preferredAmenities ?? [])].sort(), [...(after.preferredAmenities ?? before.preferredAmenities ?? [])].sort())
    && before.needsAnmeldung === after.needsAnmeldung && before.flintaOnly === after.flintaOnly
    && before.swapListingId === after.swapListingId && (before.budgetPeriod ?? "month") === after.budgetPeriod
    && priceIsUnchangedOrLower(before.maxBudgetCents, after.maxBudgetCents)
    && (after.title === undefined || limitedTextCorrection(comparableCopy(before.correctionBaseline?.title ?? before.title, addresses), after.title))
    && limitedTextCorrection(comparableCopy((before.correctionBaseline ?? before).note, addresses), after.note);
}

/** A free launch post stays free while it is the same post: same city, no later end and still an end date if it had one. */
function sameLaunchPost(
  before: { city: string; country: string; endDay: number | null }, after: { city: string; country: string; endDay: number | null },
): boolean {
  return before.city.trim().toLowerCase() === after.city.trim().toLowerCase()
    && before.country.toLowerCase() === after.country.toLowerCase()
    && (before.endDay === null || (after.endDay !== null && after.endDay <= before.endDay));
}

export function keepsLaunchOffer(before: Pick<FullListing, "city" | "country" | "blocks" | "openEndedStartDay">, after: ListingInput): boolean {
  return sameLaunchPost(
    { city: before.city, country: before.country,
      endDay: (before.openEndedStartDay ?? null) !== null ? null : Math.max(...before.blocks.map((block) => block.endDay)) },
    { city: after.publicLocation.city, country: after.publicLocation.country,
      endDay: after.openEndedStart ? null : Math.max(...after.blocks.map((block) => toDayNumber(block.end))) },
  );
}

export function keepsLaunchSearch(before: Pick<HousingRequest, "city" | "country" | "checkOut">, after: RequestInput): boolean {
  return sameLaunchPost(
    { city: before.city, country: before.country, endDay: before.checkOut },
    { city: after.city, country: after.country, endDay: after.checkOut === null ? null : toDayNumber(after.checkOut) },
  );
}
