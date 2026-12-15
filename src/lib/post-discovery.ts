import { paidListingVisibility, paidListingVisibilitySql } from "./listing-visibility-policy";
import { and, eq, gt, isNotNull, or, sql } from "drizzle-orm";
import { availabilityBlocks, housingRequestPeriods, housingRequests, listings, users } from "@/db/schema";
import { todayInBerlin } from "./dates";

export const approvedPostOwner = () => and(eq(users.memberStatus, "member"), eq(users.isBanned, false),
  or(eq(users.communityActivationRequired, false), isNotNull(users.communityActivatedAt)));

export const verifiedPostOwner = () => and(approvedPostOwner(), eq(users.idCheckStatus, "verified"));

export function liveOfferFilter(today = todayInBerlin(), owner = verifiedPostOwner()) {
  return and(eq(listings.status, "published"), sql`${listings.pausedReason} is distinct from 'pricing_review'`, sql`exists (
    select 1 from ${availabilityBlocks}
    where ${availabilityBlocks.listingId} = ${listings.id}
      and ${availabilityBlocks.endDay} > ${today}
  )`, paidListingVisibility("offer", listings.id, listings.hostId, listings.launchEntitled), owner);
}

export function liveSearchFilter(today = todayInBerlin(), owner = verifiedPostOwner()) {
  return and(eq(housingRequests.status, "open"), gt(housingRequests.checkOut, today), sql`exists (
    select 1 from ${housingRequestPeriods}
    where ${housingRequestPeriods.requestId} = ${housingRequests.id}
      and ${housingRequestPeriods.kind} = 'requested' and ${housingRequestPeriods.endDay} > ${today}
  )`,
    paidListingVisibility("search", housingRequests.id, housingRequests.seekerId, housingRequests.launchEntitled), owner);
}

/** Raw search SQL uses the same visibility gates as Drizzle and Telegram. */
export function liveOfferSql(todayParam: string) {
  return `l.status = 'published'
    AND l.paused_reason IS DISTINCT FROM 'pricing_review'
    AND ${paidListingVisibilitySql()}
    AND EXISTS (SELECT 1 FROM users owner WHERE owner.id = l.host_id
      AND owner.member_status = 'member' AND NOT owner.is_banned AND owner.id_check_status = 'verified'
      AND (NOT owner.community_activation_required OR owner.community_activated_at IS NOT NULL))
    AND EXISTS (SELECT 1 FROM availability_blocks live WHERE live.listing_id = l.id AND live.end_day > ${todayParam})`;
}
