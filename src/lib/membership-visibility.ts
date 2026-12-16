import { paidListingVisibility } from "./listing-visibility-policy";
import { and, eq, gt, or, sql, type SQLWrapper } from "drizzle-orm";
import { getDb } from "@/db";
import { availabilityBlocks, housingRequestPeriods, housingRequests, listings, users } from "@/db/schema";
import { todayInBerlin } from "./dates";
import { onboardingReady } from "./onboarding-progress";
import { activePublishingPeriod } from "./publishing-rights";
import { countActive, LIMITS, listingCityConflicts, withPostOwnerLock, type PostKind } from "./post-limits";

export async function reconcileListingVisibility(now = new Date(), restoreFor?: string) {
  const db = getDb();
  const day = todayInBerlin(now);
  const due = await Promise.all([
    db.select({ id: listings.id, userId: listings.hostId, reason: listings.pausedReason }).from(listings)
      .where(and(restoreFor ? eq(listings.hostId, restoreFor) : undefined,
        or(restoreFor ? undefined : and(eq(listings.status, "published"), sql`NOT ${paidListingVisibility("offer", listings.id, listings.hostId, listings.launchEntitled, now)}`),
        and(eq(listings.status, "paused"), eq(listings.pausedReason, "membership_expiry"), activePaidSql(listings.hostId, now))))).limit(100),
    db.select({ id: housingRequests.id, userId: housingRequests.seekerId, reason: housingRequests.pausedReason }).from(housingRequests)
      .where(and(restoreFor ? eq(housingRequests.seekerId, restoreFor) : undefined,
        or(restoreFor ? undefined : and(eq(housingRequests.status, "open"), sql`NOT ${paidListingVisibility("search", housingRequests.id, housingRequests.seekerId, housingRequests.launchEntitled, now)}`),
        and(eq(housingRequests.status, "paused"), eq(housingRequests.pausedReason, "membership_expiry"), activePaidSql(housingRequests.seekerId, now))))).limit(100),
  ]);
  const changed: { kind: PostKind; id: number }[] = [];
  for (const [kind, posts] of [["offer", due[0]], ["search", due[1]]] as const) {
    for (const post of posts) {
      const updated = await withPostOwnerLock(post.userId, async tx => {
        const restoring = post.reason === "membership_expiry";
        if (restoring) {
          const [owner] = await tx.select().from(users).where(eq(users.id, post.userId));
          if (!owner || !onboardingReady(owner)
            || !await activePublishingPeriod(tx, post.userId, now)
            || await countActive(tx, kind, post.userId) >= LIMITS[kind]) return false;
        }
        const changes = { pausedReason: restoring ? null : "membership_expiry" as const, updatedAt: now.getTime() };
        if (kind === "offer") {
          if (restoring && await listingCityConflicts(tx, post.userId, post.id)) return false;
          const [row] = await tx.update(listings).set({ ...changes, status: restoring ? "published" : "paused" })
            .where(and(eq(listings.id, post.id), eq(listings.status, restoring ? "paused" : "published"),
              restoring ? and(eq(listings.pausedReason, "membership_expiry"), sql`EXISTS (
                SELECT 1 FROM ${availabilityBlocks}
                WHERE ${availabilityBlocks.listingId} = ${listings.id} AND ${availabilityBlocks.endDay} > ${day}
              )`) : sql`NOT ${paidListingVisibility("offer", listings.id, listings.hostId, listings.launchEntitled, now)}`))
            .returning({ id: listings.id });
          return Boolean(row);
        }
        const [row] = await tx.update(housingRequests).set({ ...changes, status: restoring ? "open" : "paused" })
          .where(and(eq(housingRequests.id, post.id), eq(housingRequests.status, restoring ? "paused" : "open"),
            restoring ? and(eq(housingRequests.pausedReason, "membership_expiry"), gt(housingRequests.checkOut, day), sql`EXISTS (
                SELECT 1 FROM ${housingRequestPeriods}
                WHERE ${housingRequestPeriods.requestId} = ${housingRequests.id}
                  AND ${housingRequestPeriods.kind} = 'requested' AND ${housingRequestPeriods.endDay} > ${day}
              )`)
              : sql`NOT ${paidListingVisibility("search", housingRequests.id, housingRequests.seekerId, housingRequests.launchEntitled, now)}`))
          .returning({ id: housingRequests.id });
        return Boolean(row);
      });
      if (updated) changed.push({ kind, id: post.id });
    }
  }
  return changed;
}

function activePaidSql(ownerId: SQLWrapper, now: Date) {
  const clock = sql`${now.toISOString()}::timestamptz`;
  return sql`EXISTS (
    SELECT 1 FROM publishing_memberships p
    WHERE p.user_id = ${ownerId} AND p.starts_at <= ${clock} AND p.ends_at > ${clock}
  )`;
}
