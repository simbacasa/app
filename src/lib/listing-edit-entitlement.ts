import { redactPropertyAddress } from "./property-address";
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

export function offerCorrection(before: FullListing, after: ListingInput): boolean {
  if ((before.fixedStayPrice?.cents ?? null) !== (after.fixedStayCents ?? null)) return false;
  const blocks = mergeBlocks(after.blocks.map((block) => ({ startDay: toDayNumber(block.start), endDay: toDayNumber(block.end) })));
  const flex = pruneFlexibleDays(after.flexibleDays.map(toDayNumber), blocks).sort((a, b) => a - b);
  const copy = before.correctionBaseline ?? before;
  const publicCopy = (value: string | null) => value === null ? null : redactPropertyAddress(value);
  return before.city.toLowerCase() === after.publicLocation.city.toLowerCase()
    && before.country === after.publicLocation.country
    && (before.neighbourhood ?? "").toLowerCase() === (after.publicLocation.neighbourhood ?? "").toLowerCase()
    && before.roomType === after.roomType && before.flatmateCount === after.flatmateCount
    && before.maxGuests === after.maxGuests && before.flintaOnly === after.flintaOnly
    && before.depositCents === after.depositCents && before.anmeldung === (after.anmeldung && before.country === "DE")
    && before.petsAllowed === after.petsAllowed && before.minNights === after.minNights && before.maxNights === after.maxNights
    && before.swapDestination === (after.swapDestination ?? null)
    && equal(before.blocks, blocks) && equal(before.flexibleDays, flex) && equal(before.photoKeys, after.photoKeys)
    && priceIsUnchangedOrLower(before.priceNightCents, after.priceNightCents)
    && priceIsUnchangedOrLower(before.priceWeekCents, after.priceWeekCents)
    && priceIsUnchangedOrLower(before.priceMonthCents, after.priceMonthCents)
    && limitedTextCorrection(publicCopy(copy.title), after.title)
    && limitedTextCorrection(publicCopy(copy.description), after.description ?? null)
    && limitedTextCorrection(publicCopy(copy.summary), after.summary ?? null);
}

export function searchCorrection(before: HousingRequest, after: RequestInput): boolean {
  return before.city === after.city && before.country === after.country
    && before.cityLat === after.cityLat && before.cityLng === after.cityLng
    && equal(requestPeriods(before), normaliseRequestPeriods(after))
    && before.datesFlexible === after.datesFlexible && equal([...before.areas].sort(), [...after.areas].sort())
    && before.roomType === after.roomType && before.guests === after.guests
    && before.withChildren === after.withChildren && before.withPets === after.withPets
    && equal([...(before.preferredAmenities ?? [])].sort(), [...(after.preferredAmenities ?? before.preferredAmenities ?? [])].sort())
    && before.needsAnmeldung === after.needsAnmeldung && before.flintaOnly === after.flintaOnly
    && before.swapListingId === after.swapListingId && (before.budgetPeriod ?? "month") === after.budgetPeriod
    && priceIsUnchangedOrLower(before.maxBudgetCents, after.maxBudgetCents)
    && limitedTextCorrection(before.correctionBaseline ? before.correctionBaseline.note : before.note, after.note);
}
