import { redactStripeIdentity } from "./stripe-identity-sandbox";
import { deleteSandboxSession } from "./didit-sandbox";
import { finishHostedEvidenceCleanup, queueSandboxAccountCleanup } from "./identity-provider";
/**
 * Account deletion (P0-G), spec ch. 16: "account deletion must remove active
 * posts and unnecessary data".
 *
 * deleteAccount() runs in three steps:
 *
 *  1. One transaction (the member's users row locked):
 *     - their offers are archived and their searches closed first, so they
 *       leave discovery and matching at once, whatever happens next;
 *     - everything outside the database that must go is queued in
 *       deletion_cleanup: group posts (by post key) and stored files (listing
 *       photos, their uploaded avatar, any ID images) — keys only, no
 *       personal data;
 *     - the users row is deleted. Foreign keys remove the rest: sessions and
 *       logins (signs them out everywhere), offers, searches, availability,
 *       photo rows, contact reveals, stays they hosted, reviews they wrote or
 *       received, private stay feedback they gave (and, with a stay they
 *       hosted, the guest's feedback on it). Reports they filed are kept with the
 *       reporter anonymised (moderation records). Admin decisions they made
 *       about others stay, with "by" anonymised.
 *  2. The queue is worked through right away (Telegram, R2).
 *  3. Anything that failed stays queued and the daily cron retries it, so no
 *     step is silently skipped.
 *
 * Nothing about payments exists yet (no Stripe), so there is nothing to keep
 * for accounting. Legal retention periods are still to be decided: see
 * docs/FIRST_PRIDE_SPRINT_1_HANDOVER.md. No arbitrary periods are applied.
 *
 * Banned members can't reach this (requireUser refuses them), so a ban can't
 * be undone by deleting and signing up again; admins handle those cases.
 */
import { assertHqMemberTarget, auditMemberSafety, retainSafetyFlagForDeletion } from "./hq-member-safety";
import type { SafetyReason } from "./hq-safety-policy";
import { billingLock, closeBillingBeforeAccountDeletion } from "./membership-renewal";
import { endMembershipWithRefund, removalEmail } from "./member-removal";
import { sendBillingEmail } from "./billing-email";
import { contribution } from "./membership-contract";
import { and, eq, isNull, lt, sql } from "drizzle-orm";
import { getDb } from "@/db";
import { deletionCleanup, housingRequests, listingPhotos, listings, users } from "@/db/schema";
import { deletePhoto } from "./photos";
import { deleteIdPhoto } from "./id-photo-storage";
import { requireEnv } from "./env";
import { offerKey, syncTelegramPost, type PostKey } from "./telegram-posts";

export interface DeletionReport {
  deleted: boolean;
  offersRemoved: number;
  searchesRemoved: number;
  queued: number;
  cleanedUp: number;
  stillQueued: number;
}

/** The storage key of an avatar we host, or null for a Telegram picture or none. */
export function ownAvatarKey(image: string | null): string | null {
  if (!image) return null;
  const base = (process.env.NEXT_PUBLIC_PHOTOS_BASE_URL ?? "").replace(/\/$/, "");
  if (!base || !image.startsWith(base + "/")) return null;
  const key = image.slice(base.length + 1).replace(/^cdn-cgi\/image\/[^/]+\//, "");
  return /^avatars\/[\w.-]+$/.test(key) ? key : null;
}

export async function deleteAccount(userId: string, hq?: {
  actor: string;
  reason?: string;
  retention?: { reason: SafetyReason; context: string };
}): Promise<DeletionReport> {
  const db = getDb();
  const plan = await db.transaction(async (tx) => {
    await billingLock(tx, userId);
    const [user] = await tx.execute<{ id: string; image: string | null; id_doc_key: string | null; id_selfie_key: string | null }>(
      sql`SELECT id, image, id_doc_key, id_selfie_key FROM users WHERE id = ${userId} FOR UPDATE`);
    if (!user) return null;
    if (hq) {
      await assertHqMemberTarget(tx, userId, hq.actor);
      if (hq.retention) await retainSafetyFlagForDeletion(tx, userId, hq.actor, hq.retention);
      if (hq.retention) await auditMemberSafety(tx, hq.actor, "hq-account-deleted");
      else await tx.execute(sql`INSERT INTO hq_audit (actor_id, action, reason)
        VALUES (${hq.actor}, 'hq-account-deleted', ${hq.reason ?? null})`);
    }
    // When HQ deletes a member, their unused days are refunded. Deleting your own account only stops renewal.
    const membership = hq ? await endMembershipWithRefund(tx, userId) : null;
    if (!hq) await closeBillingBeforeAccountDeletion(userId, tx);
    if (hq && membership?.cents) await tx.execute(sql`INSERT INTO hq_audit (actor_id, action, reason)
      VALUES (${hq.actor}, 'hq-deletion-refund', ${`${contribution(membership.cents, "en")} · ${membership.refundId}`})`);

    const offers = await tx.select({ id: listings.id }).from(listings).where(eq(listings.hostId, userId));
    const photos = await tx.select({ key: listingPhotos.r2Key }).from(listingPhotos)
      .innerJoin(listings, eq(listingPhotos.listingId, listings.id))
      .where(eq(listings.hostId, userId));
    const searches = await tx.select({ id: housingRequests.id }).from(housingRequests)
      .where(eq(housingRequests.seekerId, userId));

    // Out of discovery and matching first.
    await tx.update(listings).set({ status: "archived", updatedAt: Date.now() }).where(eq(listings.hostId, userId));
    await tx.update(housingRequests).set({ status: "closed", updatedAt: Date.now() })
      .where(eq(housingRequests.seekerId, userId));

    const tasks: (typeof deletionCleanup.$inferInsert)[] = [
      ...offers.flatMap((o) => [offerKey(o.id), `${offerKey(o.id)}:swap`]
        .map((ref) => ({ kind: "telegram_post" as const, ref }))),
      ...searches.flatMap((r) => [`search:${r.id}`, `search:${r.id}:swap`]
        .map((ref) => ({ kind: "telegram_post" as const, ref }))),
      ...photos.map((p) => ({ kind: "r2_object" as const, ref: p.key, bucket: "photos" as const })),
      ...[ownAvatarKey(user.image)].filter((k): k is string => Boolean(k))
        .map((key) => ({ kind: "r2_object" as const, ref: key, bucket: "photos" as const })),
      ...[user.id_doc_key, user.id_selfie_key].filter((k): k is string => Boolean(k))
        .map((key) => ({ kind: "r2_object" as const, ref: key, bucket: "id" as const })),
    ];
    const queued = tasks.length > 0
      ? await tx.insert(deletionCleanup).values(tasks).returning({ id: deletionCleanup.id })
      : [];

    const sandboxTasks = await queueSandboxAccountCleanup(tx, userId);
    await tx.delete(users).where(eq(users.id, userId));
    return { offers: offers.length, searches: searches.length, taskIds: [...queued.map((q) => q.id), ...sandboxTasks], membership };
  });

  if (!plan) return { deleted: false, offersRemoved: 0, searchesRemoved: 0, queued: 0, cleanedUp: 0, stillQueued: 0 };
  const { done, failed } = await processDeletionCleanup(plan.taskIds);
  if (plan.membership?.cents && plan.membership.email) {
    // The account and its mail queue are gone, so this is sent once, directly.
    const mail = removalEmail(new Date(), plan.membership.cents, null);
    await sendBillingEmail(`member-deleted:${plan.membership.refundId}`, plan.membership.email, mail.subject, mail.text, mail.design)
      .catch(() => console.warn("The refund email for a deleted member could not be sent."));
  }
  return {
    deleted: true, offersRemoved: plan.offers, searchesRemoved: plan.searches,
    queued: plan.taskIds.length, cleanedUp: done, stillQueued: failed,
  };
}

/** Work through queued cleanup (all open tasks, or just the given ones). Never throws. */
export async function processDeletionCleanup(onlyIds?: number[]): Promise<{ done: number; failed: number }> {
  const db = getDb();
  const open = await db.select().from(deletionCleanup)
    .where(and(isNull(deletionCleanup.doneAt), lt(deletionCleanup.attempts, 50)));
  const tasks = onlyIds ? open.filter((t) => onlyIds.includes(t.id)) : open;
  let done = 0, failed = 0;
  for (const task of tasks) {
    try {
      if (task.kind === "telegram_post") {
        const outcome = await syncTelegramPost(task.ref as PostKey, null);
        if (outcome === "held_unknown") throw new Error("a send of this post had no answer; an admin must check the group");
      } else if (task.kind === "didit_sandbox") {
        await deleteSandboxSession(task.ref);
        await finishHostedEvidenceCleanup(task.kind, task.ref);
        done++;
        continue;
      } else if (task.kind === "stripe_identity_sandbox") {
        const outcome = await redactStripeIdentity(task.ref);
        if (outcome === "confirmed") {
          await finishHostedEvidenceCleanup(task.kind, task.ref);
          done++;
        } else if (outcome === "requested" && !task.providerRequestedAt) {
          await db.update(deletionCleanup).set({ providerRequestedAt: new Date(), lastError: null })
            .where(and(eq(deletionCleanup.id, task.id), isNull(deletionCleanup.doneAt)));
        }
        continue;
      } else if (task.bucket === "id") {
        await deleteIdPhoto(task.ref);
      } else {
        await deletePhoto(task.ref, requireEnv("R2_BUCKET"));
      }
      await db.update(deletionCleanup).set({ doneAt: new Date(), lastError: null, attempts: task.attempts + 1, ...((task.bucket === "id") ? { ref: "" } : {}) })
        .where(and(eq(deletionCleanup.id, task.id), isNull(deletionCleanup.doneAt)));
      done++;
    } catch (error) {
      failed++;
      await db.update(deletionCleanup).set({
        attempts: task.attempts + 1,
        lastError: task.kind === "didit_sandbox" ? "Didit sandbox deletion failed." : task.kind === "stripe_identity_sandbox" ? "Stripe Identity redaction could not be confirmed." : task.bucket === "id" ? "Identity photo deletion failed." : (error instanceof Error ? error.message : String(error)).slice(0, 500),
      }).where(and(eq(deletionCleanup.id, task.id), isNull(deletionCleanup.doneAt)));
      console.warn(`Deletion cleanup #${task.id} (${task.kind}) failed; will retry.`);
    }
  }
  return { done, failed };
}
