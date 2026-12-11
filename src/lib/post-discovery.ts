import { and, eq, gt, sql } from "drizzle-orm";
import { availabilityBlocks, housingRequests, listings, users } from "@/db/schema";
import { todayInBerlin } from "./dates";

export const approvedPostOwner = () => and(eq(users.memberStatus, "member"), eq(users.isBanned, false));

export function liveOfferFilter(today = todayInBerlin()) {
  return and(eq(listings.status, "published"), sql`${listings.pausedReason} is distinct from 'pricing_review'`, sql`exists (
    select 1 from ${availabilityBlocks}
    where ${availabilityBlocks.listingId} = ${listings.id}
      and ${availabilityBlocks.endDay} > ${today}
  )`, approvedPostOwner());
}

export function liveSearchFilter(today = todayInBerlin()) {
  return and(eq(housingRequests.status, "open"), gt(housingRequests.checkOut, today), approvedPostOwner());
}

/** Raw search SQL uses the same visibility gates as Drizzle and Telegram. */
export function liveOfferSql(todayParam: string) {
  return `l.status = 'published'
    AND l.paused_reason IS DISTINCT FROM 'pricing_review'
    AND EXISTS (SELECT 1 FROM users owner WHERE owner.id = l.host_id
      AND owner.member_status = 'member' AND NOT owner.is_banned)
    AND EXISTS (SELECT 1 FROM availability_blocks live WHERE live.listing_id = l.id AND live.end_day > ${todayParam})`;
}
