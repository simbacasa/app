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
 *     - contract emails are copied to kept_contract_emails, because the law
 *       asks us to keep them for longer than the account;
 *     - everything outside the database that must go is queued in
 *       deletion_cleanup: group posts (by post key) and stored files (listing
 *       photos, photos in saved drafts, their uploaded avatar, any ID images) —
 *       keys only, no personal data;
 *     - the users row is deleted. Foreign keys remove the rest: sessions and
 *       logins (signs them out everywhere), offers, searches, availability,
 *       photo rows, contact reveals, stays they hosted, reviews they
 *       received (those they wrote stay, by a "Former member"), ordinary private check-ins they gave or got on a stay they
 *       hosted, and closed concerns about a stay. Reports they filed and
 *       concerns that are open or on hold are kept without the name of
 *       whoever wrote them, if that's the account that goes. Admin decisions they made
 *       about others stay, with "by" anonymised.
 *  2. The queue is worked through right away (Telegram, R2).
 *  3. Anything that failed stays queued and the daily cron retries it, so no
 *     step is silently skipped.
 *
 * Invoices and payments stay at Stripe. How long everything else is kept is in
 * src/lib/data-retention-policy.ts.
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
import { and, eq, inArray, isNull, lt, sql } from "drizzle-orm";
import { getDb } from "@/db";
import { redactListingContactDetails } from "./listing-draft";
import { deletionCleanup, housingRequests, keptContractEmails, listingPhotos, listings, reviews, users } from "@/db/schema";
import type { Tx } from "./post-limits";
import { deletePhoto, isOwnListingUpload } from "./photos";
import { deleteIdPhoto } from "./id-photo-storage";
import { requireEnv } from "./env";
import { offerKey, syncTelegramPost, type PostKey } from "./telegram-posts";
import { leaveGroup } from "./group-access";

export interface DeletionReport {
  deleted: boolean;
  offersRemoved: number;
  searchesRemoved: number;
  queued: number;
  cleanedUp: number;
  stillQueued: number;
  /** HQ deleted them, but Telegram refused to take them out of the group. */
  removeFromGroupByHand: boolean;
}

/** The storage key of an avatar we host, or null for a Telegram picture or none. */
export function ownAvatarKey(image: string | null): string | null {
  if (!image) return null;
  const base = (process.env.NEXT_PUBLIC_PHOTOS_BASE_URL ?? "").replace(/\/$/, "");
  if (!base || !image.startsWith(base + "/")) return null;
  const key = image.slice(base.length + 1).replace(/^cdn-cgi\/image\/[^/]+\//, "");
  return /^avatars\/[\w.-]+$/.test(key) ? key : null;
}

type CleanupTask = typeof deletionCleanup.$inferInsert;

export const photoTasks = (keys: Iterable<string>): CleanupTask[] =>
  [...new Set(keys)].map(ref => ({ kind: "r2_object", ref, bucket: "photos" }));

/** Photos in a member's saved drafts. Only keys issued to that member count: a draft is whatever their browser sent. */
export async function draftPhotoKeys(tx: Tx, ownerId: string, draftId?: string) {
  const rows = await tx.execute<{ key: string }>(sql`
    SELECT DISTINCT photo.key FROM publishing_drafts d
    CROSS JOIN LATERAL jsonb_array_elements_text(
      CASE WHEN jsonb_typeof(d.snapshot->'photoKeys') = 'array' THEN d.snapshot->'photoKeys' ELSE '[]'::jsonb END) AS photo(key)
    WHERE d.owner_id = ${ownerId} AND (${draftId ?? null}::uuid IS NULL OR d.id = ${draftId ?? null}::uuid)`);
  return [...rows].map(row => row.key).filter(key => isOwnListingUpload(key, ownerId));
}

/** Group messages and stored photos that must go with these posts. */
export async function postCleanupTasks(tx: Tx, offers: number[], searches: number[]): Promise<CleanupTask[]> {
  const photos = offers.length
    ? await tx.select({ key: listingPhotos.r2Key }).from(listingPhotos).where(inArray(listingPhotos.listingId, offers)) : [];
  return [
    ...[...offers.map(offerKey), ...searches.map(id => `search:${id}`)].flatMap(ref =>
      [ref, `${ref}:swap`].map(ref => ({ kind: "telegram_post" as const, ref }))),
    ...photoTasks(photos.map(photo => photo.key)),
  ];
}

/** Contract, cancellation, refund and removal emails that were sent. Reminders and other notices go with the account. */
async function keepContractEmails(tx: Tx, userId: string) {
  await tx.execute(sql`
    INSERT INTO kept_contract_emails (key, kind, recipient, subject, body, sent_at)
    SELECT m.key, m.kind, coalesce(nullif(m.payload->>'recipient', ''), b.email), m.payload->>'subject',
      m.payload->>'text', m.sent_at
    FROM membership_billing_mail m LEFT JOIN membership_billing b ON b.user_id = m.user_id
    WHERE m.user_id = ${userId} AND m.sent_at IS NOT NULL AND m.payload IS NOT NULL
      AND (m.kind IN ('contract', 'refund', 'cancellation-date') OR m.key LIKE 'member-removed:%')
      AND coalesce(nullif(m.payload->>'recipient', ''), b.email) IS NOT NULL
    ON CONFLICT (key) DO NOTHING`);
}

/**
 * A concern the team is still looking into, or keeps for a legal claim, stays whichever of the two accounts goes.
 * One about this member keeps their name, the home and the dates. One they wrote no longer says who wrote it.
 * A closed concern goes with either account.
 */
async function keepStayConcerns(tx: Tx, userId: string) {
  await tx.execute(sql`
    DELETE FROM stay_feedback f WHERE f.mood = 'not_right' AND NOT f.flag_open AND f.kept_details->'hold' IS NULL
      AND (f.author_id = ${userId} OR f.kept_details->>'aboutId' = ${userId}
        OR EXISTS (SELECT 1 FROM stays s WHERE s.id = f.stay_id AND (s.host_id = ${userId} OR s.guest_id = ${userId})))`);
  await tx.execute(sql`
    UPDATE stay_feedback f SET
      kept_details = coalesce(f.kept_details, '{}') || CASE WHEN f.kept_details->'title' IS NOT NULL THEN '{}' ELSE jsonb_build_object(
        'about', CASE WHEN f.role = 'host' THEN g.name ELSE h.name END,
        'aboutId', CASE WHEN f.role = 'host' THEN s.guest_id ELSE s.host_id END, 'title', s.listing_title,
        'startsOn', s.starts_on, 'endsOn', s.ends_on, 'cancelled', s.cancelled_at IS NOT NULL) END,
      stay_id = CASE WHEN s.host_id = ${userId} THEN NULL ELSE f.stay_id END
    FROM stays s JOIN users h ON h.id = s.host_id LEFT JOIN users g ON g.id = s.guest_id
    WHERE f.stay_id = s.id AND f.mood = 'not_right' AND (s.host_id = ${userId} OR s.guest_id = ${userId})`);
  await tx.execute(sql`UPDATE stay_feedback SET kept_details = kept_details - 'aboutId' WHERE kept_details->>'aboutId' = ${userId}`);
  await tx.execute(sql`UPDATE stay_feedback SET author_id = NULL WHERE author_id = ${userId} AND mood = 'not_right'`);
}

/** What a review could still say about who wrote it: their name, their handle and contact details. */
export function withoutAuthor(text: string, name: string | null, handle: string | null) {
  const names = [...(name ?? "").split(/\s+/), (handle ?? "").replace(/^@/, "")].filter(part => part.length > 1)
    .map(part => part.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  if (!names.length) return redactListingContactDetails(text);
  const any = `(?:${names.join("|")})`;
  return redactListingContactDetails(text)
    .replace(new RegExp(`(?<![\\p{L}\\d])${any}(?![\\p{L}\\d])`, "gu"), "[name removed]")
    // In small letters only as a signature, because a name can also be a word, such as "will".
    .replace(new RegExp(`(?<![\\p{L}\\d])${any}(?=[^\\p{L}\\d]*$)`, "giu"), "[name removed]");
}

/**
 * Reviews this member wrote stay with the person they're about, signed "Former member" (Boris, 28 Dec 2026). They lose
 * the author and the answers for our team. Reviews that aren't shown go, unless HQ is still looking into a report.
 */
async function keepWrittenReviews(tx: Tx, userId: string) {
  const rows = await tx.execute<{ id: number; body: string; reply: string | null; name: string | null; handle: string | null; stay_id: number | null;
    end_day: number; by_host: boolean; listing_id: number | null }>(sql`
    SELECT r.id, r.body, r.reply, u.name, u.telegram_handle AS handle, s.end_day, s.by_host, s.listing_id,
      CASE WHEN s.by_host THEN NULL ELSE r.stay_id END AS stay_id
    FROM reviews r JOIN users u ON u.id = r.author_id JOIN LATERAL (
      SELECT max(ends_on) AS end_day, bool_or(host_id = r.author_id) AS by_host,
        CASE WHEN count(DISTINCT listing_id) = 1 AND count(listing_id) = count(*) THEN max(listing_id) END AS listing_id
      FROM stays WHERE arrangement_id = r.arrangement_id AND cancelled_at IS NULL HAVING count(*) > 0 AND NOT bool_or(denied) AND count(ends_on) = count(*)
    ) s ON true
    WHERE r.author_id = ${userId} AND NOT u.is_banned
      AND (r.hidden_at IS NULL OR EXISTS (SELECT 1 FROM reports p WHERE p.review_id = r.id AND p.status = 'open'))`);
  for (const row of rows) {
    await tx.update(reviews).set({
      authorId: null, stayId: row.stay_id, answers: [null, null, null, null],
      body: withoutAuthor(row.body, row.name, row.handle), reply: row.reply && withoutAuthor(row.reply, row.name, row.handle),
      keptEndDay: row.end_day, keptByHost: row.by_host, keptListingId: row.listing_id,
    }).where(eq(reviews.id, row.id));
  }
}

/** `stillDue` lets the daily clean-up check again, with the account locked, that it is still due. */
export async function deleteAccount(userId: string, hq?: {
  actor: string;
  reason?: string;
  retention?: { reason: SafetyReason; context: string };
}, stillDue?: (tx: Tx) => Promise<boolean>): Promise<DeletionReport> {
  const db = getDb();
  const plan = await db.transaction(async (tx) => {
    await billingLock(tx, userId);
    const [user] = await tx.execute<{ id: string; image: string | null; id_doc_key: string | null; id_selfie_key: string | null; telegram_id: string | null }>(
      sql`SELECT id, image, id_doc_key, id_selfie_key, telegram_id FROM users WHERE id = ${userId} FOR UPDATE`);
    if (!user || (stillDue && !await stillDue(tx))) return null;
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
    const searches = await tx.select({ id: housingRequests.id }).from(housingRequests)
      .where(eq(housingRequests.seekerId, userId));

    // Out of discovery and matching first.
    await tx.update(listings).set({ status: "archived", updatedAt: Date.now() }).where(eq(listings.hostId, userId));
    await tx.update(housingRequests).set({ status: "closed", updatedAt: Date.now() })
      .where(eq(housingRequests.seekerId, userId));

    await keepContractEmails(tx, userId);
    await keepStayConcerns(tx, userId);
    if (!hq?.retention) await keepWrittenReviews(tx, userId);
    const posts = await postCleanupTasks(tx, offers.map(offer => offer.id), searches.map(search => search.id));
    const posted = new Set(posts.map(task => task.ref));
    const avatar = ownAvatarKey(user.image);
    const tasks: CleanupTask[] = [
      ...posts,
      ...photoTasks([...await draftPhotoKeys(tx, userId), ...(avatar ? [avatar] : [])].filter(key => !posted.has(key))),
      ...[user.id_doc_key, user.id_selfie_key].filter((k): k is string => Boolean(k))
        .map((key) => ({ kind: "r2_object" as const, ref: key, bucket: "id" as const })),
    ];
    const queued = tasks.length > 0
      ? await tx.insert(deletionCleanup).values(tasks).returning({ id: deletionCleanup.id })
      : [];

    const sandboxTasks = await queueSandboxAccountCleanup(tx, userId);
    await tx.delete(users).where(eq(users.id, userId));
    return { offers: offers.length, searches: searches.length, taskIds: [...queued.map((q) => q.id), ...sandboxTasks], membership, telegramId: user.telegram_id };
  });

  if (!plan) return { deleted: false, offersRemoved: 0, searchesRemoved: 0, queued: 0, cleanedUp: 0, stillQueued: 0, removeFromGroupByHand: false };
  const removeFromGroupByHand = Boolean(hq && plan.telegramId) && !await leaveGroup(Number(plan.telegramId), hq!.actor);
  const { done, failed } = await processDeletionCleanup(plan.taskIds);
  if (plan.membership?.cents && plan.membership.email) {
    // The account and its mail queue are gone, so this is sent once, directly.
    const mail = removalEmail(new Date(), plan.membership.cents, null, plan.membership.creditNote);
    const key = `member-deleted:${plan.membership.refundId}`;
    const sent = await sendBillingEmail(key, plan.membership.email, mail.subject, mail.text, mail.design)
      .catch(() => { console.warn("The refund email for a deleted member could not be sent."); return false; });
    if (sent) await db.insert(keptContractEmails).values({
      key, kind: "refund", recipient: plan.membership.email, subject: mail.subject, body: mail.text, sentAt: new Date(),
    }).onConflictDoNothing();
  }
  return {
    deleted: true, offersRemoved: plan.offers, searchesRemoved: plan.searches,
    queued: plan.taskIds.length, cleanedUp: done, stillQueued: failed, removeFromGroupByHand,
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
