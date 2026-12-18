import { paidListingVisibility } from "./listing-visibility-policy";
import { and, eq, gt, or, sql, type SQLWrapper } from "drizzle-orm";
import { getDb } from "@/db";
import { availabilityBlocks, housingRequestPeriods, housingRequests, listings, membershipBillingEvents, users } from "@/db/schema";
import { todayInBerlin } from "./dates";
import { onboardingReady } from "./onboarding-progress";
import { activePublishingPeriod } from "./publishing-rights";
import { countActive, LIMITS, listingCityConflicts, withPostOwnerLock, type PostKind, type Tx } from "./post-limits";

/** A reactivation event can pass its locked transaction to commit restoration and the notice together. */
export async function reconcileListingVisibility(now = new Date(), restoreFor?: string, locked?: Tx) {
  const db = locked ?? getDb();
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
  const restorationBatch = now.toISOString();
  for (const [kind, posts] of [["offer", due[0]], ["search", due[1]]] as const) {
    for (const post of posts) {
      const update = async (tx: Tx) => {
        const restoring = post.reason === "membership_expiry";
        if (restoring) {
          if (!restoreFor) {
            const [reactivation] = await tx.select({ key: membershipBillingEvents.key }).from(membershipBillingEvents)
              .where(and(eq(membershipBillingEvents.userId, post.userId), eq(membershipBillingEvents.kind, "telegram-membership"),
                gt(membershipBillingEvents.createdAt, new Date(now.getTime() - 7 * 86_400_000)),
                sql`${membershipBillingEvents.details}->>'notice' = 'reactivated'
                  AND ${membershipBillingEvents.details}->>'decision' IS NULL`)).limit(1);
            if (reactivation) return false;
          }
          const [owner] = await tx.select().from(users).where(eq(users.id, post.userId));
          if (!owner || !onboardingReady(owner)
            || !await activePublishingPeriod(tx, post.userId, now)
            || await countActive(tx, kind, post.userId) >= LIMITS[kind]) return false;
        }
        async function recordVisibilityChange(changed: boolean) {
          if (!changed || !restoring || restoreFor) return changed;
          // Keep the delayed notice in the same transaction as the restored post.
          const details = { notice: "restored", count: 1, restored: [{ kind, id: post.id }] };
          await tx.insert(membershipBillingEvents).values({
            key: `telegram:restored:${post.userId}:${restorationBatch}`,
            userId: post.userId, kind: "telegram-membership", details, createdAt: now,
          }).onConflictDoUpdate({
            target: membershipBillingEvents.key,
            set: { details: sql`jsonb_set(jsonb_set(${membershipBillingEvents.details}, '{restored}',
              ${membershipBillingEvents.details}->'restored' || ${JSON.stringify(details.restored)}::jsonb),
              '{count}', to_jsonb((${membershipBillingEvents.details}->>'count')::int + 1))` },
          });
          return true;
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
          return recordVisibilityChange(Boolean(row));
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
        return recordVisibilityChange(Boolean(row));
      };
      const updated = locked ? await update(locked) : await withPostOwnerLock(post.userId, update);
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
