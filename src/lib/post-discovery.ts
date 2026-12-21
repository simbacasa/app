import { paidListingVisibility, paidListingVisibilitySql } from "./listing-visibility-policy";
import { and, eq, isNotNull, or, sql } from "drizzle-orm";
import { availabilityBlocks, housingRequestPeriods, housingRequests, listings, users } from "@/db/schema";
import { todayInBerlin } from "./dates";

export const approvedPostOwner = () => and(eq(users.memberStatus, "member"), eq(users.isBanned, false),
  or(eq(users.communityActivationRequired, false), isNotNull(users.communityActivatedAt)));

export const verifiedPostOwner = () => and(approvedPostOwner(), eq(users.idCheckStatus, "verified"));

export function offerHasAvailability(today: number) {
  return sql`(${listings.openEndedStartDay} IS NOT NULL OR EXISTS (
    SELECT 1 FROM ${availabilityBlocks}
    WHERE ${availabilityBlocks.listingId} = ${listings.id}
      AND ${availabilityBlocks.endDay} > ${today}
  ))`;
}

export function searchHasAvailability(today: number) {
  return sql`(${housingRequests.checkOut} IS NULL OR (${housingRequests.checkOut} > ${today} AND EXISTS (
    SELECT 1 FROM ${housingRequestPeriods}
    WHERE ${housingRequestPeriods.requestId} = ${housingRequests.id}
      AND ${housingRequestPeriods.kind} = 'requested' AND ${housingRequestPeriods.endDay} > ${today}
  )))`;
}

export function liveOfferFilter(today = todayInBerlin(), owner = verifiedPostOwner()) {
  return and(eq(listings.status, "published"), sql`${listings.pausedReason} is distinct from 'pricing_review'`,
    offerHasAvailability(today), paidListingVisibility("offer", listings.id, listings.hostId, listings.launchEntitled), owner);
}

export function liveSearchFilter(today = todayInBerlin(), owner = verifiedPostOwner()) {
  return and(eq(housingRequests.status, "open"), searchHasAvailability(today),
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
    AND (l.open_ended_start_day IS NOT NULL OR EXISTS (SELECT 1 FROM availability_blocks live WHERE live.listing_id = l.id AND live.end_day > ${todayParam}))`;
}
