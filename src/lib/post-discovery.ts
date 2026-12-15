import { and, eq, gt, sql } from "drizzle-orm";
import { availabilityBlocks, housingRequests, listings, users } from "@/db/schema";
import { todayInBerlin } from "./dates";

export const approvedPostOwner = () => and(eq(users.memberStatus, "member"), eq(users.isBanned, false));

export const verifiedPostOwner = () => and(approvedPostOwner(), eq(users.idCheckStatus, "verified"));

export function liveOfferFilter(today = todayInBerlin(), owner = approvedPostOwner()) {
  return and(eq(listings.status, "published"), sql`${listings.pausedReason} is distinct from 'pricing_review'`, sql`exists (
    select 1 from ${availabilityBlocks}
    where ${availabilityBlocks.listingId} = ${listings.id}
      and ${availabilityBlocks.endDay} > ${today}
  )`, owner);
}

export function liveSearchFilter(today = todayInBerlin(), owner = approvedPostOwner()) {
  return and(eq(housingRequests.status, "open"), gt(housingRequests.checkOut, today), owner);
}

/** Raw search SQL uses the same visibility gates as Drizzle and Telegram. */
export function liveOfferSql(todayParam: string) {
  return `l.status = 'published'
    AND l.paused_reason IS DISTINCT FROM 'pricing_review'
    AND EXISTS (SELECT 1 FROM users owner WHERE owner.id = l.host_id
      AND owner.member_status = 'member' AND NOT owner.is_banned)
    AND EXISTS (SELECT 1 FROM availability_blocks live WHERE live.listing_id = l.id AND live.end_day > ${todayParam})`;
}
