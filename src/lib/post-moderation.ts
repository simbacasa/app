import { offerHasAvailability, searchHasAvailability } from "./post-discovery";
import { and, eq, gt, sql } from "drizzle-orm";
import { getDb, getSql } from "@/db";
import { availabilityBlocks, housingRequestPeriods, housingRequests, listings, reports, users } from "@/db/schema";
import { todayInBerlin } from "./dates";
import { paidListingVisibility } from "./listing-visibility-policy";
import { onboardingReady } from "./onboarding-progress";
import { countActive, LIMITS, listingCityConflicts, OfferCityLimitError, PostLimitError, withPostOwnerLock, type PostKind, type Tx } from "./post-limits";
import type { HidingReason } from "./post-moderation-policy";
import { Refusal } from "./refusal";

type ModerationAction = "hide" | "restore";
type AuditDetails = { reason: string; notes?: string; from: string; to: string };

export class PostModerationError extends Refusal {
  constructor(message: string, public readonly status = 409) { super(message); }
}

function detailsFromAudit(value: string | null): AuditDetails | null {
  if (!value) return null;
  try {
    const data = JSON.parse(value) as Partial<AuditDetails> | null;
    return data && typeof data.reason === "string" && typeof data.from === "string" && typeof data.to === "string"
      ? { reason: data.reason, from: data.from, to: data.to, notes: typeof data.notes === "string" ? data.notes : undefined } : null;
  } catch { return null; }
}

export async function postModerationHistory(kind: PostKind, id: number) {
  const events = await getSql()<{
    id: string; actor_id: string; action: "listing-hide" | "listing-restore";
    reason: string | null; created_at: Date;
  }[]>`SELECT id, actor_id, action, reason, created_at FROM hq_audit
    WHERE target = ${kind + ":" + id} AND action IN ('listing-hide', 'listing-restore')
    ORDER BY id DESC LIMIT 50`;
  return events.map(event => ({ ...event, details: detailsFromAudit(event.reason) }));
}

export async function requireRestorablePost(tx: Tx, kind: PostKind, id: number, userId: string, pausedReason: string | null) {
  const offer = kind === "offer";
  const table = offer ? listings : housingRequests;
  const ownerId = offer ? listings.hostId : housingRequests.seekerId;
  const [owner] = await tx.select().from(users).where(eq(users.id, userId));
  if (!owner || !onboardingReady(owner)) throw new PostModerationError("The owner must have an activated community account.");
  const [eligible] = await tx.select({ id: table.id }).from(table)
    .where(and(eq(table.id, id), paidListingVisibility(kind, table.id, ownerId, table.launchEntitled))).limit(1);
  if (!eligible || pausedReason === "pricing_review") {
    throw new PostModerationError("The post does not currently have eligible publishing access or needs a price review.");
  }
  const today = todayInBerlin();
  const [future] = offer
    ? await tx.select({ id: listings.id }).from(listings).where(and(eq(listings.id, id), offerHasAvailability(today))).limit(1)
    : await tx.select({ id: housingRequests.id }).from(housingRequests).where(and(eq(housingRequests.id, id), searchHasAvailability(today))).limit(1);
  if (!future) throw new PostModerationError("This post has no remaining availability.");
  if (await countActive(tx, kind, userId, id) >= LIMITS[kind]) throw new PostLimitError(kind);
  if (offer && await listingCityConflicts(tx, userId, id)) throw new OfferCityLimitError();
}

export async function moderatePost(input: {
  kind: PostKind; id: number; actorId: string; action: ModerationAction;
  reason: HidingReason | string; notes?: string; reportId?: number;
}) {
  const { kind, id, action, actorId, reason, notes, reportId } = input;
  const db = getDb();
  const offer = kind === "offer";
  const table = offer ? listings : housingRequests;
  const ownerId = offer ? listings.hostId : housingRequests.seekerId;
  const [target] = await db.select({ ownerId }).from(table).where(eq(table.id, id)).limit(1);
  if (!target) throw new PostModerationError("This post could not be found.", 404);

  return withPostOwnerLock(target.ownerId, async tx => {
    const [post] = await tx.select({ title: offer ? listings.title : sql<null>`null`, status: table.status, pausedReason: table.pausedReason, suspended: table.hiddenByMemberSuspension }).from(table).where(and(eq(table.id, id), eq(ownerId, target.ownerId))).for("update");
    if (!post) throw new PostModerationError("This post could not be found.", 404);
    if (post.suspended && action === "restore") throw new PostModerationError("Resolve the member suspension before restoring this post.");
    if (!post.suspended && (post.status === "hidden") === (action === "hide")) {
      throw new PostModerationError(action === "hide" ? "This post is already hidden." : "This post is no longer hidden.");
    }

    const auditTarget = kind + ":" + id;
    const activeStatus = offer ? "published" : "open";
    let nextStatus = "hidden";
    if (action === "restore") {
      const previous = await tx.execute<{ reason: string | null }>(sql`SELECT reason FROM hq_audit
        WHERE target = ${auditTarget} AND action = 'listing-hide' ORDER BY id DESC LIMIT 1`);
      const formerStatus = detailsFromAudit(previous[0]?.reason ?? null)?.from;
      const nonPublic = offer ? ["paused", "draft", "taken", "archived"] : ["paused", "found", "closed", "expired"];
      nextStatus = formerStatus && nonPublic.includes(formerStatus) ? formerStatus : activeStatus;

      if (nextStatus === activeStatus) {
        await requireRestorablePost(tx, kind, id, target.ownerId, post.pausedReason);
      }
    }

    if (reportId) {
      const [report] = await tx.update(reports).set({ status: "actioned", resolvedAt: Date.now() })
        .where(and(eq(reports.id, reportId), eq(reports.status, "open"),
          offer ? eq(reports.listingId, id) : eq(reports.requestId, id))).returning({ id: reports.id });
      if (!report) throw new PostModerationError("The open report does not match this post.");
    }
    const updatedAt = Date.now();
    if (offer) await tx.update(listings).set({ status: nextStatus as typeof listings.$inferSelect.status, hiddenByMemberSuspension: false, updatedAt })
      .where(eq(listings.id, id));
    else await tx.update(housingRequests).set({ status: nextStatus as typeof housingRequests.$inferSelect.status, hiddenByMemberSuspension: false, updatedAt })
      .where(eq(housingRequests.id, id));

    const details: AuditDetails = { reason, notes, from: post.suspended ? activeStatus : post.status, to: nextStatus };
    const [event] = await tx.execute<{ id: string }>(sql`INSERT INTO hq_audit (actor_id, action, target, reason)
      VALUES (${actorId}, ${"listing-" + action}, ${auditTarget}, ${JSON.stringify(details)}) RETURNING id`);
    return { ownerId: target.ownerId, title: post.title, online: nextStatus === activeStatus, eventId: String(event.id) };
  });
}
