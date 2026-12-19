import { and, eq, inArray, like, ne, sql } from "drizzle-orm";
import { getDb } from "@/db";
import {
  housingRequests, listingPublicationEntitlements, listings, membershipBilling, membershipBillingEvents,
  membershipDeclarations, publishingMemberships,
} from "@/db/schema";
import { queueRefundEmail } from "./membership-contract-email";
import { membershipPaymentsEnabled } from "./membership-contract";
import { clearMembershipSchedule, billingFor, billingLock } from "./membership-renewal";
import { documentInvoiceRefund, refundAnnualInvoice, refundTestPayment } from "./membership-refunds";
import { stripe } from "./stripe-membership";
import type { Executor } from "./post-limits";

export async function withdrawPublishedPosts(
  db: Executor, userId: string, paymentId: number, subscriptionId: string | null, periodStart: Date,
) {
  const sources = await db.selectDistinctOn(
    [listingPublicationEntitlements.kind, listingPublicationEntitlements.postId],
  ).from(listingPublicationEntitlements).where(eq(listingPublicationEntitlements.userId, userId))
    .orderBy(listingPublicationEntitlements.kind, listingPublicationEntitlements.postId, sql`${listingPublicationEntitlements.id} desc`);
  const independent = await db.select({
    startsAt: publishingMemberships.startsAt, endsAt: publishingMemberships.endsAt,
  }).from(publishingMemberships).where(and(eq(publishingMemberships.userId, userId), ne(publishingMemberships.id, paymentId)));
  const reliant = sources.filter((row) => {
    const attributed = row.paymentId === paymentId
      || (subscriptionId !== null && row.source === "grace"
        && row.subscriptionId === subscriptionId && row.publishedAt >= periodStart);
    return attributed && !independent.some((period) => period.startsAt <= row.publishedAt && period.endsAt > row.publishedAt);
  });
  const offerIds = reliant.filter((row) => row.kind === "offer").map((row) => row.postId);
  const searchIds = reliant.filter((row) => row.kind === "search").map((row) => row.postId);
  const now = Date.now();
  const offer = offerIds.length > 0 ? await db.update(listings)
    .set({ status: "archived", pausedReason: null, updatedAt: now })
    .where(and(eq(listings.hostId, userId), eq(listings.launchEntitled, false),
      inArray(listings.id, offerIds), inArray(listings.status, ["published", "paused"])))
    .returning({ id: listings.id }) : [];
  const search = searchIds.length > 0 ? await db.update(housingRequests)
    .set({ status: "closed", pausedReason: null, updatedAt: now })
    .where(and(eq(housingRequests.seekerId, userId), eq(housingRequests.launchEntitled, false),
      inArray(housingRequests.id, searchIds), inArray(housingRequests.status, ["open", "paused"])))
    .returning({ id: housingRequests.id }) : [];
  return { offerIds: offer.map((row) => row.id), searchIds: search.map((row) => row.id) };
}

/** Staff validate the right and match the contract before approving a test withdrawal. */
export async function approveWithdrawal(id: string, approvedBy: string) {
  if (!membershipPaymentsEnabled()) return null;
  const db = getDb();
  const [declaration] = await db.select().from(membershipDeclarations).where(eq(membershipDeclarations.id, id));
  if (!declaration || declaration.kind !== "withdraw" || declaration.reviewedAt) return null;
  const reference = declaration.contractRef;
  if (/^cs_test_[A-Za-z0-9_]+$/.test(reference)) return approveOneTimeWithdrawal(declaration, approvedBy);
  const invoiceReference = /^in_[A-Za-z0-9_]+$/.test(reference) ? reference : null;
  // Accept a profile's subscription reference or the immutable Stripe invoice ID.
  const [invoicePayment] = invoiceReference ? await db.select().from(publishingMemberships)
    .where(like(publishingMemberships.externalRef, `renewal:%:${invoiceReference}`)).limit(1) : [];
  const subId = invoiceReference ? invoicePayment?.externalRef?.split(":")[1] : reference;
  if (!subId || !/^sub_[A-Za-z0-9_]+$/.test(subId)) return null;
  const [owner] = await db.select().from(membershipBilling).where(eq(membershipBilling.subscriptionId, subId));
  if (!owner || (owner.userId !== declaration.accountUserId && owner.email.toLowerCase() !== declaration.email)) return null;

  const pendingKey = `withdrawal-pending:${subId}`;
  const claimed = await db.transaction(async (tx) => {
    await billingLock(tx, owner.userId);
    const status = await billingFor(owner.userId, tx);
    if (!status || status.subscriptionId !== subId || status.status === "withdrawn") return false;
    await tx.insert(membershipBillingEvents).values({
      key: pendingKey, userId: owner.userId, kind: "withdrawal-pending", details: { declarationId: id, approvedBy },
    }).onConflictDoNothing();
    const [claim] = await tx.select({ details: membershipBillingEvents.details }).from(membershipBillingEvents)
      .where(eq(membershipBillingEvents.key, pendingKey));
    return (claim?.details as { declarationId?: string } | undefined)?.declarationId === id;
  });
  if (!claimed) return null;

  return db.transaction(async (tx) => {
    await billingLock(tx, owner.userId);
    await tx.execute(sql`SELECT id FROM users WHERE id = ${owner.userId} FOR UPDATE`);
    const status = await billingFor(owner.userId, tx);
    if (!status || status.subscriptionId !== subId || status.status === "withdrawn") return null;
    const [payment] = await tx.select().from(publishingMemberships).where(and(eq(publishingMemberships.userId, owner.userId),
      invoiceReference ? eq(publishingMemberships.externalRef, `renewal:${subId}:${invoiceReference}`)
        : like(publishingMemberships.externalRef, `renewal:${subId}:%`)))
      .orderBy(publishingMemberships.startsAt).limit(1);
    if (!payment?.externalRef || payment.amountCents === null || payment.currency !== "eur") return null;
    const invoiceId = payment.externalRef.split(":")[2];
    const current = await stripe().subscriptions.retrieve(subId);
    if (current.livemode) throw new Error("Cannot withdraw a live Stripe subscription");
    if (current.status !== "canceled") {
      await clearMembershipSchedule(tx, owner.userId, current);
      await stripe().subscriptions.cancel(subId, { invoice_now: false, prorate: false });
    }
    if (status.failedInvoiceId) {
      const open = await stripe().invoices.retrieve(status.failedInvoiceId);
      if (open.status === "open" || open.status === "uncollectible") {
        await stripe().invoices.voidInvoice(open.id, {}, { idempotencyKey: `withdraw-void:${open.id}` });
      }
    }
    const refund = await refundAnnualInvoice(invoiceId, payment.amountCents, `withdrawal-refund:${invoiceId}`, true);
    if (refund && refund.status !== "succeeded") throw new Error("Refund is awaiting provider confirmation");
    await queueRefundEmail(tx, owner.userId, declaration.locale, refund, {
      reference, recipient: declaration.email, withdrawal: true,
    });
    const now = new Date();
    const removed = await withdrawPublishedPosts(tx, owner.userId, payment.id, subId, payment.startsAt);
    // Keep payment history for the receipt; end access without affecting other memberships.
    await tx.update(publishingMemberships)
      .set({ endsAt: sql`GREATEST(${publishingMemberships.startsAt}, LEAST(${publishingMemberships.endsAt}, ${now.toISOString()}::timestamptz))` })
      .where(and(eq(publishingMemberships.userId, owner.userId), like(publishingMemberships.externalRef, `renewal:${subId}:%`)));
    await tx.update(membershipBilling).set({
      status: "withdrawn", graceUntil: null, failedInvoiceId: null, failedPeriodAt: null, cancelAt: now,
    }).where(eq(membershipBilling.userId, owner.userId));
    await tx.update(membershipDeclarations).set({ reviewedAt: now, effectiveAt: now }).where(eq(membershipDeclarations.id, id));
    await tx.insert(membershipBillingEvents).values({
      key: `withdrawal:${invoiceId}`, userId: owner.userId, kind: "withdrawal",
      details: { declarationId: id, approvedBy, refundId: refund?.id, cents: payment.amountCents, ...removed },
    }).onConflictDoNothing();
    return { ...removed, userId: owner.userId };
  });
}

async function approveOneTimeWithdrawal(declaration: typeof membershipDeclarations.$inferSelect, approvedBy: string) {
  const db = getDb();
  const [payment] = await db.select().from(publishingMemberships)
    .where(eq(publishingMemberships.externalRef, declaration.contractRef));
  if (!payment || payment.currency !== "eur" || !payment.amountCents) return null;
  const session = await stripe().checkout.sessions.retrieve(declaration.contractRef);
  const intent = typeof session.payment_intent === "string" ? session.payment_intent : session.payment_intent?.id;
  if (session.livemode || session.mode !== "payment" || session.payment_status !== "paid" || !intent
    || session.client_reference_id !== payment.userId
    || (payment.userId !== declaration.accountUserId
      && (session.customer_details?.email ?? session.customer_email)?.toLowerCase() !== declaration.email)) return null;
  return db.transaction(async (tx) => {
    await billingLock(tx, payment.userId);
    await tx.execute(sql`SELECT id FROM users WHERE id = ${payment.userId} FOR UPDATE`);
    const key = `withdrawal:${declaration.contractRef}`;
    const [existing] = await tx.select({ key: membershipBillingEvents.key }).from(membershipBillingEvents)
      .where(eq(membershipBillingEvents.key, key));
    if (existing) return null;
    const refund = await refundTestPayment({ payment_intent: intent }, payment.amountCents!, `withdrawal-refund:${declaration.contractRef}`, true);
    const invoiceId = typeof session.invoice === "string" ? session.invoice : session.invoice?.id;
    if (invoiceId && refund) await documentInvoiceRefund(invoiceId, refund);
    if (refund && refund.status !== "succeeded") throw new Error("Refund is awaiting provider confirmation");
    await queueRefundEmail(tx, payment.userId, declaration.locale, refund, {
      reference: declaration.contractRef, recipient: declaration.email, withdrawal: true,
    });
    const now = new Date();
    const removed = await withdrawPublishedPosts(tx, payment.userId, payment.id, null, payment.startsAt);
    await tx.update(publishingMemberships)
      .set({ endsAt: sql`GREATEST(${publishingMemberships.startsAt}, LEAST(${publishingMemberships.endsAt}, ${now.toISOString()}::timestamptz))` })
      .where(eq(publishingMemberships.id, payment.id));
    await tx.update(membershipDeclarations).set({ reviewedAt: now, effectiveAt: now }).where(eq(membershipDeclarations.id, declaration.id));
    await tx.insert(membershipBillingEvents).values({
      key, userId: payment.userId, kind: "withdrawal",
      details: { declarationId: declaration.id, approvedBy, refundId: refund?.id, cents: payment.amountCents, ...removed },
    });
    return { ...removed, userId: payment.userId };
  });
}
