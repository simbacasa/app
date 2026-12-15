import { sql, type SQL, type SQLWrapper } from "drizzle-orm";
import type { PostKind } from "./post-limits";

export const LISTING_GRACE_DAYS = 7;
const graceDuration = sql.raw(`interval '${LISTING_GRACE_DAYS * 24} hours'`);

function graceCutoff(now: Date) {
  return sql`${new Date(now.getTime() - LISTING_GRACE_DAYS * 86_400_000).toISOString()}::timestamptz`;
}

export function paidListingVisibility(kind: PostKind, postId: SQLWrapper, ownerId: SQLWrapper, launch: SQLWrapper, now: Date | SQL = sql`CURRENT_TIMESTAMP`) {
  const clock = now instanceof Date ? sql`${now.toISOString()}::timestamptz` : now;
  const cutoff = now instanceof Date ? graceCutoff(now) : sql`(${clock} - ${graceDuration})`;
  return sql<boolean>`(${launch} OR NOT EXISTS (
    SELECT 1 FROM listing_publication_entitlements e
    WHERE e.kind = ${kind} AND e.post_id = ${postId} AND e.user_id = ${ownerId}
      AND e.source IN ('paid', 'grace')
  ) OR EXISTS (
    SELECT 1 FROM publishing_memberships p
    WHERE p.user_id = ${ownerId} AND p.starts_at <= ${clock}
      AND p.ends_at > ${cutoff}
  ))`;
}

export function paidListingVisibilitySql() {
  // The aliases here are fixed by search-query and telegram-posts.
  return `(l.launch_entitled OR NOT EXISTS (
    SELECT 1 FROM listing_publication_entitlements e
    WHERE e.kind = 'offer' AND e.post_id = l.id AND e.user_id = l.host_id
      AND e.source IN ('paid', 'grace')
  ) OR EXISTS (
    SELECT 1 FROM publishing_memberships p
    WHERE p.user_id = l.host_id AND p.starts_at <= CURRENT_TIMESTAMP
      AND p.ends_at > CURRENT_TIMESTAMP - interval '${LISTING_GRACE_DAYS * 24} hours'
  ))`;
}

export function listingGraceExists(ownerId: SQLWrapper, now: Date) {
  const clock = sql`${now.toISOString()}::timestamptz`;
  return sql<boolean>`EXISTS (
    SELECT 1 FROM publishing_memberships p
    WHERE p.user_id = ${ownerId} AND p.starts_at <= ${clock} AND p.ends_at <= ${clock}
      AND p.ends_at > ${graceCutoff(now)}
  )`;
}
