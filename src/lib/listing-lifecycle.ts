import { and, eq, gt, inArray, lte, sql } from "drizzle-orm";
import { getSql } from "@/db";
import { availabilityBlocks, flexibleDays, housingRequests, listings } from "@/db/schema";
import { todayInBerlin } from "./dates";
import { askAboutOutcome } from "./post-outcomes";
import { withPostOwnerLock } from "./post-limits";
import { getRequest } from "./requests";
import { requestPeriods } from "./request-periods";

export async function expireListingPeriods(today = todayInBerlin()) {
  const candidates = await getSql()<Array<{ kind: "offer" | "search"; id: number; owner: string }>>`
    SELECT 'offer' AS kind, l.id, l.host_id AS owner FROM listings l
    WHERE EXISTS (SELECT 1 FROM availability_blocks b WHERE b.listing_id=l.id AND b.end_day<=${today})
       OR (l.status IN ('published','paused') AND l.open_ended_start_day IS NULL AND NOT EXISTS
         (SELECT 1 FROM availability_blocks b WHERE b.listing_id=l.id AND b.end_day>${today}))
    UNION ALL
    SELECT 'search', r.id, r.seeker_id FROM housing_requests r
    WHERE EXISTS (SELECT 1 FROM housing_request_periods p
      WHERE p.request_id=r.id AND p.kind='requested' AND p.end_day<=${today})
       OR (r.status IN ('open','paused') AND r.check_out<=${today})
    ORDER BY owner, kind, id
  `;
  const changed: (typeof candidates)[number][] = [];
  for (const post of candidates) {
    const touched = await withPostOwnerLock(post.owner, async tx => {
      if (post.kind === "search") {
        const request = await getRequest(post.id, tx);
        if (!request || request.seekerId !== post.owner || request.checkOut === null) return false;
        const open = requestPeriods(request);
        const remaining = open.filter(period => period.endDay > today);
        const expired = !remaining.length && (request.status === "open" || request.status === "paused");
        if (!expired && open.length === remaining.length) return false;
        const fallback = remaining.at(-1);
        await tx.update(housingRequests).set({
          requestedPeriods: remaining,
          checkIn: fallback?.startDay ?? request.checkIn,
          checkOut: fallback?.endDay ?? request.checkOut,
          ...(expired ? { status: "expired" as const, pausedReason: null } : {}),
        }).where(eq(housingRequests.id, post.id));
        if (expired) await askAboutOutcome(tx, post, open);
        return true;
      }

      const [offer] = await tx.select({ status: listings.status, openEndedStartDay: listings.openEndedStartDay }).from(listings)
        .where(and(eq(listings.id, post.id), eq(listings.hostId, post.owner))).for("update");
      if (!offer) return false;
      const removed = await tx.delete(availabilityBlocks)
        .where(and(eq(availabilityBlocks.listingId, post.id), lte(availabilityBlocks.endDay, today)))
        .returning({ startDay: availabilityBlocks.startDay, endDay: availabilityBlocks.endDay });
      await tx.delete(flexibleDays).where(and(eq(flexibleDays.listingId, post.id), sql`NOT EXISTS (
        SELECT 1 FROM ${availabilityBlocks} WHERE ${availabilityBlocks.listingId}=${post.id}
        AND ${availabilityBlocks.startDay}<=${flexibleDays.day} AND ${availabilityBlocks.endDay}>${flexibleDays.day}
      )`));
      const [future] = await tx.select({ id: availabilityBlocks.id }).from(availabilityBlocks)
        .where(and(eq(availabilityBlocks.listingId, post.id), gt(availabilityBlocks.endDay, today))).limit(1);
      const archived = future || offer.openEndedStartDay !== null ? [] : await tx.update(listings)
        .set({ status: "archived", pausedReason: null })
        .where(and(eq(listings.id, post.id), inArray(listings.status, ["published", "paused"])))
        .returning({ id: listings.id });
      if (archived.length) await askAboutOutcome(tx, post, removed);
      return removed.length > 0 || archived.length > 0;
    });
    if (touched) changed.push(post);
  }
  return changed;
}
