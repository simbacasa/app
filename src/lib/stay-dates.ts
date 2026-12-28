import { and, eq, gt, isNull, lt } from "drizzle-orm";
import { availabilityBlocks, flexibleDays, listings, stayOfferNights, stays } from "@/db/schema";
import { mergeBlocks, pruneFlexibleDays, removeBookedNights } from "./blocks";
import { todayInBerlin } from "./dates";
import { freeNights } from "./home-sharing-experiences";
import { setListingStatus } from "./listings";
import type { Block } from "./matching";
import { readFixedStayPrice } from "./pricing";
import { countActiveOffers, LIMITS, listingCityConflicts, OfferCityLimitError, PostLimitError, withPostOwnerLock, type Tx } from "./post-limits";

/** Remember which nights this stay takes out of the offer, so the host can put them back if plans change. */
export async function holdOfferNights(tx: Tx, stayId: number, nights: Block[]) {
  if (nights.length) await tx.insert(stayOfferNights).values(nights.map(({ startDay, endDay }) => ({ stayId, startDay, endDay })));
}

/** The part of these open dates that a stay covers. */
export function coveredNights(open: Block[], stay: Block): Block[] {
  return mergeBlocks(open.map(block => ({ startDay: Math.max(block.startDay, stay.startDay), endDay: Math.min(block.endDay, stay.endDay) })));
}

/** Take these nights out of the home's open dates. A home with no dates left is marked as rented. */
export async function bookOpenNights(tx: Tx, listing: { id: number; hostId: string; fixedStayCents: number | null }, periods: Block[]) {
  const today = todayInBerlin();
  const ofListing = eq(availabilityBlocks.listingId, listing.id);
  const previous = await tx.select().from(availabilityBlocks).where(ofListing);
  const remaining = periods.reduce((blocks, period) => removeBookedNights(blocks, period), mergeBlocks(previous))
    .filter(block => block.endDay > today);
  const flexible = await tx.select({ day: flexibleDays.day }).from(flexibleDays).where(eq(flexibleDays.listingId, listing.id));
  await tx.delete(availabilityBlocks).where(ofListing);
  if (remaining.length) await tx.insert(availabilityBlocks).values(remaining.map(block => ({ ...block, listingId: listing.id })));
  await tx.delete(flexibleDays).where(eq(flexibleDays.listingId, listing.id));
  const keptDays = pruneFlexibleDays(flexible.map(({ day }) => day), remaining);
  if (keptDays.length) await tx.insert(flexibleDays).values(keptDays.map(day => ({ listingId: listing.id, day })));
  if (!remaining.length) return setListingStatus(listing.id, listing.hostId, "taken", tx);
  const bookedOpenDates = previous.some(block => periods.some(period =>
    period.startDay < block.endDay && block.startDay < period.endDay));
  await tx.update(listings).set({
    updatedAt: Date.now(),
    matchChangedAt: Date.now(),
    ...(listing.fixedStayCents !== null ? { status: "paused" as const, pausedReason: "pricing_review" as const } : {}),
    ...(bookedOpenDates ? { availabilityConfirmedAt: new Date() } : {}),
  }).where(eq(listings.id, listing.id));
}

/**
 * Put the free nights of a cancelled, shortened or mistaken stay back into the same post. It's the same offer
 * with the same dates as before, so it needs no new publication. The two-post and one-per-city limits still hold.
 */
export async function putDatesBack(arrangement: string, hostId: string):
Promise<{ status: "online" | "price" | "saved"; listingId: number } | { status: "none" | "hidden" }> {
  return withPostOwnerLock(hostId, async tx => {
    const today = todayInBerlin();
    const periods = await tx.select().from(stays)
      .where(and(eq(stays.arrangementId, arrangement), eq(stays.hostId, hostId))).for("update");
    const listingId = periods.find(period => period.listingId !== null)?.listingId;
    if (!listingId) return { status: "none" };
    const [listing] = await tx.select().from(listings).where(and(eq(listings.id, listingId), eq(listings.hostId, hostId))).for("update");
    if (!listing || listing.status === "draft" || listing.openEndedStartDay !== null) return { status: "none" };
    if (listing.status === "hidden") return { status: "hidden" };

    const others = (await tx.select({ startsOn: stays.startsOn, endsOn: stays.endsOn }).from(stays)
      .where(and(eq(stays.listingId, listingId), isNull(stays.cancelledAt), eq(stays.denied, false), gt(stays.endsOn, today))))
      .flatMap(stay => stay.startsOn !== null && stay.endsOn !== null ? [{ startDay: stay.startsOn, endDay: stay.endsOn }] : []);
    const back: Block[] = [];
    for (const period of periods) {
      const held = await tx.select().from(stayOfferNights).where(eq(stayOfferNights.stayId, period.id));
      const free = freeNights({ starts_on: period.startsOn, ends_on: period.endsOn, cancelled_at: period.cancelledAt, denied: period.denied }, held, today);
      // Somebody else may have these nights by now.
      const open = others.reduce((nights, stay) => removeBookedNights(nights, stay), free);
      if (!free.length) continue;
      back.push(...open);
      await tx.delete(stayOfferNights).where(eq(stayOfferNights.stayId, period.id));
      await holdOfferNights(tx, period.id, free.reduce((nights, night) => removeBookedNights(nights, night), mergeBlocks(held)));
    }
    if (!back.length) return { status: "none" };

    await tx.delete(availabilityBlocks).where(and(eq(availabilityBlocks.listingId, listingId), lt(availabilityBlocks.endDay, today + 1)));
    const current = await tx.select().from(availabilityBlocks).where(eq(availabilityBlocks.listingId, listingId));
    await tx.delete(availabilityBlocks).where(eq(availabilityBlocks.listingId, listingId));
    const blocks = mergeBlocks([...current, ...back]);
    await tx.insert(availabilityBlocks).values(blocks.map(({ startDay, endDay }) => ({ listingId, startDay, endDay })));

    // A price for the whole stay only fits the period it was set for.
    const price = readFixedStayPrice(listing);
    const priceFits = !price || (blocks.length === 1 && blocks[0].startDay === price.startDay && blocks[0].endDay === price.endDay);
    const goesOnline = priceFits && (listing.status === "taken" || listing.status === "archived"
      || listing.pausedReason === "pricing_review");
    if (goesOnline && await countActiveOffers(tx, hostId, listingId) >= LIMITS.offer) throw new PostLimitError("offer");
    const now = Date.now();
    await tx.update(listings).set({
      updatedAt: now, matchChangedAt: now,
      ...(!priceFits ? { status: "paused" as const, pausedReason: "pricing_review" as const }
        : goesOnline ? { status: "published" as const, pausedReason: null, availabilityConfirmedAt: new Date() } : {}),
    }).where(eq(listings.id, listingId));
    if (goesOnline && await listingCityConflicts(tx, hostId, listingId)) throw new OfferCityLimitError();
    return { status: !priceFits ? "price" : goesOnline || listing.status === "published" ? "online" : "saved", listingId };
  });
}
