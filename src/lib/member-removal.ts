import { and, desc, eq, gt, gte, inArray, isNotNull, like, lte, ne, or, sql } from "drizzle-orm";
import { randomUUID } from "node:crypto";
import { getDb, getServiceDb } from "@/db";
import {
  identityCodes, membershipBilling, membershipBillingEvents, membershipBillingMail, membershipDeclarations, publishingMemberships, users,
} from "@/db/schema";
import { assertHqMemberTarget, HqMemberError } from "./hq-member-safety";
import { hideMemberPosts } from "./hq-member-management";
import { contribution, membershipPaymentsEnabled, unusedContribution } from "./membership-contract";
import { refundRemainingMembership } from "./membership-refunds";
import { billingFor, billingLock, clearMembershipSchedule, closeBillingBeforeAccountDeletion, subscriptionState } from "./membership-renewal";
import type { Executor } from "./post-limits";
import { stripe } from "./stripe-membership";
import type { CreditNoteFile, EmailDesign } from "./transactional-email/render";
import { reportError } from "./report-error";

const REMOVED = "member-removed";
const LIVE = ["active", "past_due", "unpaid", "trialing"];

/** Cancel the subscription in Stripe, waive an open renewal and end the paid time now. Moves no money and is safe to repeat. */
export async function stopMembership(db: Executor, row: typeof membershipBilling.$inferSelect, subscriptionId: string) {
  let current = await stripe().subscriptions.retrieve(subscriptionId);
  if (current.status !== "canceled") {
    await clearMembershipSchedule(db, row.userId, current);
    current = await stripe().subscriptions.cancel(subscriptionId, { invoice_now: false, prorate: false });
  }
  if (row.failedInvoiceId) {
    const open = await stripe().invoices.retrieve(row.failedInvoiceId);
    if (open.status === "open" || open.status === "uncollectible") {
      await stripe().invoices.voidInvoice(open.id, {}, { idempotencyKey: `removal-void:${open.id}` });
    }
  }
  // Stripe's own end time, so the cancellation webhook finds nothing left to refund.
  const ended = current.ended_at ? new Date(current.ended_at * 1000) : new Date();
  await db.update(publishingMemberships)
    .set({ endsAt: sql`GREATEST(${publishingMemberships.startsAt}, LEAST(${publishingMemberships.endsAt}, ${ended.toISOString()}::timestamptz))` })
    .where(and(eq(publishingMemberships.userId, row.userId), like(publishingMemberships.externalRef, `renewal:${subscriptionId}:%`)));
  await db.update(membershipBilling).set({
    status: "canceled", cancelAt: ended, graceUntil: null, failedInvoiceId: null, failedPeriodAt: null,
  }).where(eq(membershipBilling.userId, row.userId));
  return ended;
}

/**
 * End a paid membership now and refund its unused days.
 *
 * The refund comes first. If it fails, nothing has changed and staff can try again. If a later step
 * fails, a retry finds the refund by its key in Stripe and never pays it twice.
 */
export async function endMembershipWithRefund(db: Executor, userId: string) {
  const row = await billingFor(userId, db);
  if (!row?.subscriptionId || !LIVE.includes(row.status)) {
    await closeBillingBeforeAccountDeletion(userId, db);
    return { cents: 0, refundId: null, reference: row?.subscriptionId ?? null, email: row?.email || null, creditNote: undefined };
  }
  const subscriptionId = row.subscriptionId;
  const [withdrawing] = await db.select({ key: membershipBillingEvents.key }).from(membershipBillingEvents)
    .where(eq(membershipBillingEvents.key, `withdrawal-pending:${subscriptionId}`));
  if (withdrawing) throw new HqMemberError("This member’s withdrawal is being processed. Finish it first.");
  try {
    const refund = await refundRemainingMembership(db, userId, subscriptionId, new Date(), row.locale, false);
    if (refund && (!refund.refundId || refund.status === "failed" || refund.status === "canceled")) throw new Error("Refund was not accepted");
    await stopMembership(db, row, subscriptionId);
    return { cents: refund?.cents ?? 0, refundId: refund?.refundId ?? null, reference: subscriptionId, email: row.email || null,
      creditNote: refund?.creditNote };
  } catch (error) {
    if (error instanceof HqMemberError) throw error;
    console.error("Membership could not be ended with a refund", error);
    reportError(error, "Ending a membership with a refund");
    throw new HqMemberError("The membership couldn’t be ended and refunded, so this member hasn’t been removed. Suspend them for now and try again.", 502);
  }
}

/** The one email a removed member gets: why, when it ended, what comes back and how to answer. */
export function removalEmail(ended: Date, cents: number, reason: string | null, creditNote?: CreditNoteFile) {
  const date = ended.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Berlin" });
  const text = [
    `Your SimbaCasa membership ended on ${date}. Your posts are no longer visible.`,
    ...(reason ? ["", `Reason: ${reason}`] : []),
    ...(cents > 0 ? ["", `Refund for your unused days: ${contribution(cents, "en")}`,
      "The refund goes to your original payment method. It may take a few days to appear. No further payments will be taken."] : []),
    "", "If you think this is a mistake, write to hello@simbacasa.com and tell us what happened.",
  ].join("\n");
  const design: EmailDesign = { scenario: "membership-removed", locale: "en", creditNote };
  return { subject: "Your SimbaCasa membership has ended", text, design };
}

export async function removeMember(id: string, actor: string, reason: string, notes: string | null = null) {
  return getServiceDb().transaction(async tx => {
    await billingLock(tx, id);
    await assertHqMemberTarget(tx, id, actor);
    const [person] = await tx.select({ status: users.memberStatus, email: users.accountEmail, verified: users.accountEmailVerifiedAt })
      .from(users).where(eq(users.id, id));
    if (person.status !== "member") throw new HqMemberError("Only a member can be removed.");
    if (await memberRemoval(id, tx)) throw new HqMemberError("This member has already been removed.");
    const membership = await endMembershipWithRefund(tx, id);
    const now = new Date();
    await tx.update(users).set({ isBanned: true, updatedAt: now }).where(eq(users.id, id));
    const posts = await hideMemberPosts(tx, id);
    const key = `${REMOVED}:${randomUUID()}`;
    await tx.insert(membershipBillingEvents).values({
      key, userId: id, kind: REMOVED, details: { cents: membership.cents, refundId: membership.refundId, reason }, createdAt: now,
    });
    const recipient = membership.email ?? (person.verified ? person.email : null);
    if (recipient) await tx.insert(membershipBillingMail).values({
      key, userId: id, kind: "publishing-notice", periodAt: now, payload: { ...removalEmail(now, membership.cents, reason, membership.creditNote), recipient },
    });
    await tx.execute(sql`INSERT INTO hq_audit (actor_id, action, target, reason)
      VALUES (${actor}, 'member-removed', ${id}, ${[reason, notes].filter(Boolean).join("\n")})`);
    return { posts, cents: membership.cents, emailed: Boolean(recipient) };
  });
}

/** The removal that still applies, or null. Letting someone back in closes it. */
export async function memberRemoval(userId: string, db: Executor = getDb()) {
  const [event] = await db.select({ details: membershipBillingEvents.details, at: membershipBillingEvents.createdAt })
    .from(membershipBillingEvents)
    .where(and(eq(membershipBillingEvents.userId, userId), eq(membershipBillingEvents.kind, REMOVED)))
    .orderBy(desc(membershipBillingEvents.createdAt)).limit(1);
  if (!event) return null;
  const details = event.details as { cents?: number; reason?: string };
  return { at: event.at, cents: details.cents ?? 0, reason: details.reason ?? null };
}

const comparableName = (name: string | null) =>
  (name ?? "").normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase().replace(/\s+/g, " ").trim();

/** How an applicant resembles a removed member: the same person on the ID, the birth date and one name, or only the profile name. */
export type RemovedMatch = { id: string; at: Date; reason: string | null; match: "id" | "birth-date" | "name" };

/**
 * Applicants who may be someone we removed, as a note for the reviewer. It blocks nobody, because two people
 * can have the same name. The block itself needs no list: a removed member's account stays, so their
 * Telegram account opens it and their email address can't be used for another one.
 */
export async function removedMatches(applicantIds: string[]) {
  const matches = new Map<string, RemovedMatch[]>();
  if (!applicantIds.length) return matches;
  const db = getDb();
  const person = { id: users.id, name: users.name, code: identityCodes };
  const [applicants, removals] = await Promise.all([
    db.select(person).from(users).leftJoin(identityCodes, eq(identityCodes.userId, users.id)).where(inArray(users.id, applicantIds)),
    db.select({ ...person, at: membershipBillingEvents.createdAt, details: membershipBillingEvents.details })
      .from(membershipBillingEvents).innerJoin(users, eq(users.id, membershipBillingEvents.userId))
      .leftJoin(identityCodes, eq(identityCodes.userId, users.id))
      .where(and(eq(membershipBillingEvents.kind, REMOVED), eq(users.isBanned, true))),
  ]);
  for (const applicant of applicants) {
    const found = removals.flatMap(({ id, at, details, ...removed }) => {
      const match = id === applicant.id ? null : resemblance(applicant, removed);
      return match ? [{ id, at, match, reason: (details as { reason?: string }).reason ?? null }] : [];
    });
    if (found.length) matches.set(applicant.id, found);
  }
  return matches;
}

type Comparable = { name: string | null; code: typeof identityCodes.$inferSelect | null };

function resemblance(a: Comparable, b: Comparable): RemovedMatch["match"] | null {
  if (a.code && b.code) {
    if (a.code.personCode === b.code.personCode) return "id";
    if ((a.code.firstNameCode && a.code.firstNameCode === b.code.firstNameCode)
      || (a.code.lastNameCode && a.code.lastNameCode === b.code.lastNameCode)) return "birth-date";
  }
  const name = comparableName(a.name);
  return name && name === comparableName(b.name) ? "name" : null;
}

/** For HQ: who has been removed, and what each paying member would get back today. */
export async function removalOverview(now = new Date()) {
  const db = getDb();
  const [removed, periods] = await Promise.all([
    db.select({ id: membershipBillingEvents.userId }).from(membershipBillingEvents).where(eq(membershipBillingEvents.kind, REMOVED)),
    db.select().from(publishingMemberships).where(and(
      eq(publishingMemberships.source, "payment"), like(publishingMemberships.externalRef, "renewal:%"),
      lte(publishingMemberships.startsAt, now), gt(publishingMemberships.endsAt, now))),
  ]);
  return {
    removed: new Set(removed.map(row => row.id)),
    refunds: new Map(periods.map(row => [row.userId, unusedContribution(row.amountCents ?? 0, row.startsAt, row.endsAt, now)])),
  };
}

/** Switch Stripe's automatic retries of an open invoice off or on. Returns the invoice if it was open. */
async function collectFailedRenewal(invoiceId: string | null, collect: boolean) {
  if (!invoiceId) return null;
  const invoice = await stripe().invoices.retrieve(invoiceId);
  if (invoice.status !== "open") return null;
  await stripe().invoices.update(invoiceId, { auto_advance: collect });
  return invoiceId;
}

/**
 * A suspended member isn't charged for a renewal. Suspension lets the paid period run out, and
 * restoring them switches renewal back on unless they cancelled in the meantime.
 * Safe to repeat: the daily cron runs it for anyone the first attempt missed.
 */
export async function syncSuspendedRenewal(userId: string) {
  if (!membershipPaymentsEnabled()) return;
  await getServiceDb().transaction(async tx => {
    await billingLock(tx, userId);
    const row = await billingFor(userId, tx);
    if (!row?.subscriptionId || !LIVE.includes(row.status)) return;
    const [person] = await tx.select({ suspended: users.isBanned }).from(users).where(eq(users.id, userId));
    const key = `suspension-stop:${row.subscriptionId}`;
    const [stopped] = await tx.select({ at: membershipBillingEvents.createdAt, details: membershipBillingEvents.details })
      .from(membershipBillingEvents).where(eq(membershipBillingEvents.key, key));
    if (person.suspended === Boolean(stopped)) return;
    let current = await stripe().subscriptions.retrieve(row.subscriptionId);
    if (person.suspended) {
      const periodEnd = current.items.data[0]?.current_period_end;
      if (current.status === "canceled" || !periodEnd || periodEnd * 1000 <= Date.now()) return;
      const alreadyEnding = Boolean(current.cancel_at);
      if (!alreadyEnding) {
        await clearMembershipSchedule(tx, userId, current);
        current = await stripe().subscriptions.update(current.id, { cancel_at: periodEnd, proration_behavior: "none" });
        await subscriptionState(tx, row, current);
      }
      // A renewal that failed before the suspension must not be retried during it.
      const paused = await collectFailedRenewal(row.failedInvoiceId, false);
      await tx.insert(membershipBillingEvents).values({ key, userId, kind: "suspension-stop",
        details: { cancelAt: alreadyEnding ? null : periodEnd, pausedInvoiceId: paused } });
      return;
    }
    const details = stopped.details as { cancelAt: number | null; pausedInvoiceId: string | null };
    await collectFailedRenewal(details.pausedInvoiceId, true);
    const [cancelled] = await tx.select({ id: membershipDeclarations.id }).from(membershipDeclarations).where(and(
      ne(membershipDeclarations.kind, "withdraw"), gte(membershipDeclarations.submittedAt, stopped.at),
      or(eq(membershipDeclarations.accountUserId, userId), eq(membershipDeclarations.contractRef, row.subscriptionId),
        eq(membershipDeclarations.email, row.email.toLowerCase())))).limit(1);
    if (!cancelled && current.status !== "canceled" && details.cancelAt && current.cancel_at === details.cancelAt) {
      current = await stripe().subscriptions.update(current.id, { cancel_at: "", proration_behavior: "none" });
      await subscriptionState(tx, row, current);
    }
    await tx.delete(membershipBillingEvents).where(eq(membershipBillingEvents.key, key));
  });
}

export async function syncSuspendedRenewals() {
  if (!membershipPaymentsEnabled()) return 0;
  const candidates = await getDb().select({ id: membershipBilling.userId }).from(membershipBilling)
    .innerJoin(users, eq(users.id, membershipBilling.userId))
    .where(and(isNotNull(membershipBilling.subscriptionId), inArray(membershipBilling.status, LIVE),
      sql`${users.isBanned} <> EXISTS (
        SELECT 1 FROM membership_billing_events e WHERE e.key = 'suspension-stop:' || ${membershipBilling.subscriptionId})`)).limit(50);
  let failed = 0;
  for (const { id } of candidates) await syncSuspendedRenewal(id).catch(() => { failed++; });
  if (failed) throw new Error(`${failed} suspended renewals could not be updated`);
  return candidates.length;
}
