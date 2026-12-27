import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, createListing, createUser, hasTestDatabase, testSql } from "@/test/db-fixtures";
import { deleteAccount } from "../account-deletion";
import { changeMemberSuspension } from "../hq-member-management";
import { memberRemoval, removalEmail, removalOverview, removeMember, syncSuspendedRenewal, syncSuspendedRenewals } from "../member-removal";
import { processRenewalEvent } from "../membership-renewal";

const api = vi.hoisted(() => ({
  subscriptions: { retrieve: vi.fn(), update: vi.fn(), cancel: vi.fn() },
  invoices: { retrieve: vi.fn(), update: vi.fn(), voidInvoice: vi.fn() },
  invoicePayments: { list: vi.fn() },
  refunds: { list: vi.fn(), create: vi.fn() },
  creditNotes: { list: vi.fn(), create: vi.fn(), preview: vi.fn() },
  checkout: { sessions: { retrieve: vi.fn() } },
}));
vi.mock("@/lib/stripe-membership", async (importOriginal) => ({
  ...await importOriginal<typeof import("@/lib/stripe-membership")>(), stripe: () => api,
}));

describe.skipIf(!hasTestDatabase)("removing a paying member", () => {
  const sql = hasTestDatabase ? testSql() : null!;
  const actor = "itest_removal_owner";
  const member = "itest_removal_member";
  const sub = "sub_removal";
  const day = 86_400_000;
  // 165 of 365 days used, 200 left: €20 * 200 / 365 = €10.96.
  const startsAt = new Date(Date.now() - 165 * day);
  const endsAt = new Date(startsAt.getTime() + 365 * day);
  const periodEnd = Math.floor(endsAt.getTime() / 1000);
  let subscription: { id: string; status: string; cancel_at: number | null; ended_at: number | null; [key: string]: unknown };
  let refunds: { id: string; amount: number; status: string; metadata: Record<string, string> }[];

  beforeEach(async () => {
    vi.resetAllMocks();
    vi.stubEnv("MEMBERSHIP_PAYMENTS", "sandbox");
    vi.stubEnv("STRIPE_SECRET_KEY", "sk_test_mock");
    vi.stubEnv("STRIPE_WEBHOOK_SECRET", "whsec_mock");
    vi.stubEnv("STRIPE_MEMBERSHIP_PRODUCT", "prod_mock");
    await cleanup(sql);
    await createUser(sql, actor, { isAdmin: true });
    await createUser(sql, member);
    await sql`insert into membership_billing (user_id, customer_id, subscription_id, checkout_id, status, email, locale, consent_version, consent_at, contribution_cents, starts_at, renewal_at)
      values (${member}, 'cus_removal', ${sub}, 'cs_test_removal', 'active', 'removed@example.com', 'en', 'test', now(), 2000, ${startsAt}, ${endsAt})`;
    await sql`insert into membership_billing_events (key, user_id, kind, details) values ('cs_test_removal', ${member}, 'consent', ${sql.json({ attempt: "attempt" })})`;
    await sql`insert into publishing_memberships (user_id, starts_at, ends_at, source, external_ref, amount_cents, currency)
      values (${member}, ${startsAt}, ${endsAt}, 'payment', ${`renewal:${sub}:in_removal`}, 2000, 'eur')`;
    subscription = { id: sub, object: "subscription", customer: "cus_removal", status: "active", cancel_at: null, ended_at: null, schedule: null,
      start_date: Math.floor(startsAt.getTime() / 1000), metadata: { userId: member, membershipAttempt: "attempt" },
      items: { data: [{ id: "si", current_period_start: Math.floor(startsAt.getTime() / 1000), current_period_end: periodEnd,
        price: { id: "price", unit_amount: 2000, recurring: { interval: "year" } } }] } };
    refunds = [];
    api.subscriptions.retrieve.mockImplementation(async () => subscription);
    api.subscriptions.update.mockImplementation(async (_id, params) => subscription = { ...subscription, cancel_at: params.cancel_at || null });
    api.subscriptions.cancel.mockImplementation(async () => subscription = { ...subscription, status: "canceled", ended_at: Math.floor(Date.now() / 1000) });
    api.invoices.retrieve.mockResolvedValue({ id: "in_removal", status: "paid", currency: "eur", amount_paid: 2000, total: 2000 });
    api.invoicePayments.list.mockResolvedValue({ data: [{ payment: { payment_intent: "pi_removal" } }] });
    api.refunds.list.mockImplementation(() => refunds);
    api.refunds.create.mockImplementation(async ({ amount, metadata }) => {
      const refund = { id: "re_removal", amount, metadata, status: "succeeded" };
      refunds.push(refund);
      return refund;
    });
    api.creditNotes.list.mockReturnValue([]);
    api.creditNotes.create.mockResolvedValue({ number: "SC-1-CN-01", pdf: "https://pay.stripe.com/credit_notes/x/pdf" });
    api.checkout.sessions.retrieve.mockResolvedValue({ id: "cs_test_removal", consent: { terms_of_service: "accepted" } });
  });
  afterAll(async () => { vi.unstubAllEnvs(); await cleanup(sql); await sql.end(); });

  it("ends the membership now, refunds the unused days once and tells the member why", async () => {
    const listing = await createListing(sql, member, "published");
    expect((await removalOverview()).refunds.get(member)).toBe(1096);
    expect(await removeMember(member, actor, "Repeated spam.", "Internal detail")).toMatchObject({ cents: 1096, emailed: true, posts: [{ kind: "offer", id: listing }] });
    expect(api.refunds.create).toHaveBeenCalledWith(expect.objectContaining({ payment_intent: "pi_removal", amount: 1096 }), expect.anything());
    expect(api.subscriptions.cancel).toHaveBeenCalledWith(sub, { invoice_now: false, prorate: false });
    const [state] = await sql`select u.is_banned, b.status, p.ends_at <= now() as ended, l.status as post from users u
      join membership_billing b on b.user_id=u.id join publishing_memberships p on p.user_id=u.id join listings l on l.host_id=u.id where u.id=${member}`;
    expect(state).toEqual({ is_banned: true, status: "canceled", ended: true, post: "hidden" });
    expect(await memberRemoval(member)).toMatchObject({ cents: 1096, reason: "Repeated spam." });
    const mail = await sql`select payload from membership_billing_mail where user_id=${member}`;
    expect(mail).toHaveLength(1);
    expect(mail[0].payload.recipient).toBe("removed@example.com");
    expect(mail[0].payload.text).toContain("€10.96");
    expect(mail[0].payload.design.creditNote).toEqual({ number: "SC-1-CN-01", pdf: "https://pay.stripe.com/credit_notes/x/pdf" });
    expect(mail[0].payload.text).toContain("Repeated spam.");
    expect(mail[0].payload.text).not.toContain("Internal detail");

    // Stripe's own cancellation event afterwards must not refund or email again.
    await processRenewalEvent({ id: "evt_removed", type: "customer.subscription.deleted", data: { object: subscription } } as never);
    expect(api.refunds.create).toHaveBeenCalledTimes(1);
    expect(await sql`select key from membership_billing_mail where user_id=${member}`).toHaveLength(1);
    await expect(removeMember(member, actor, "Again")).rejects.toThrow("already been removed");
  });

  it("changes nothing when the refund fails, and a retry never pays twice", async () => {
    api.refunds.create.mockRejectedValueOnce(new Error("insufficient balance"));
    await expect(removeMember(member, actor, "Spam")).rejects.toThrow("hasn’t been removed");
    expect(api.subscriptions.cancel).not.toHaveBeenCalled();
    expect((await sql`select is_banned from users where id=${member}`)[0].is_banned).toBe(false);
    api.subscriptions.cancel.mockRejectedValueOnce(new Error("timeout"));
    await expect(removeMember(member, actor, "Spam")).rejects.toThrow("hasn’t been removed");
    expect(await removeMember(member, actor, "Spam")).toMatchObject({ cents: 1096 });
    expect(refunds).toHaveLength(1);
  });

  it("removes a member who never paid without touching Stripe, and staff are protected", async () => {
    await sql`delete from membership_billing where user_id=${member}`;
    await sql`delete from publishing_memberships where user_id=${member}`;
    await sql`update users set account_email='free@example.com', account_email_verified_at=now() where id=${member}`;
    expect(await removeMember(member, actor, "Spam")).toMatchObject({ cents: 0, emailed: true });
    expect(api.subscriptions.retrieve).not.toHaveBeenCalled();
    await expect(removeMember(actor, "itest_other", "Spam")).rejects.toThrow("protected");
  });

  it("can remove someone already suspended, and letting them back in clears the removal", async () => {
    await changeMemberSuspension(member, actor, true, null);
    await syncSuspendedRenewal(member);
    expect(await removeMember(member, actor, "Spam")).toMatchObject({ cents: 1096 });
    await changeMemberSuspension(member, actor, false, "Mistake");
    await syncSuspendedRenewal(member);
    expect(await memberRemoval(member)).toBeNull();
    expect((await removalOverview()).removed.has(member)).toBe(false);
  });

  it("refunds before HQ deletes an account, but not when members delete their own", async () => {
    expect((await deleteAccount(member, { actor, reason: "Fraud" })).deleted).toBe(true);
    expect(refunds.map(refund => refund.amount)).toEqual([1096]);
    expect(await sql`select reason from hq_audit where actor_id=${actor} and action='hq-deletion-refund' order by id desc limit 1`).toEqual([{ reason: "€10.96 · re_removal" }]);
  });

  it("keeps a member's own deletion as it was", async () => {
    expect((await deleteAccount(member)).deleted).toBe(true);
    expect(api.subscriptions.cancel).toHaveBeenCalled();
    expect(refunds).toEqual([]);
  });

  it("stops renewal while suspended and switches it back on afterwards", async () => {
    await changeMemberSuspension(member, actor, true, null);
    expect(await syncSuspendedRenewals()).toBe(1);
    expect(subscription.cancel_at).toBe(periodEnd);
    expect(await syncSuspendedRenewals()).toBe(0);
    expect(refunds).toEqual([]);
    await changeMemberSuspension(member, actor, false, "Resolved");
    expect(await syncSuspendedRenewals()).toBe(1);
    expect(subscription.cancel_at).toBeNull();
    expect((await sql`select cancel_at from membership_billing where user_id=${member}`)[0].cancel_at).toBeNull();
  });

  it("stops retrying a failed renewal during a suspension and resumes afterwards", async () => {
    await sql`update membership_billing set status='past_due', failed_invoice_id='in_failed' where user_id=${member}`;
    subscription.status = "past_due";
    api.invoices.retrieve.mockResolvedValue({ id: "in_failed", status: "open" });
    await changeMemberSuspension(member, actor, true, null);
    expect(await syncSuspendedRenewals()).toBe(1);
    expect(api.invoices.update).toHaveBeenLastCalledWith("in_failed", { auto_advance: false });
    await changeMemberSuspension(member, actor, false, "Resolved");
    await syncSuspendedRenewals();
    expect(api.invoices.update).toHaveBeenLastCalledWith("in_failed", { auto_advance: true });
  });

  it("respects a cancellation, made before or during a suspension", async () => {
    subscription.cancel_at = periodEnd;
    await sql`update membership_billing set cancel_at=${endsAt} where user_id=${member}`;
    await changeMemberSuspension(member, actor, true, null);
    await syncSuspendedRenewal(member);
    await changeMemberSuspension(member, actor, false, "Resolved");
    await syncSuspendedRenewal(member);
    expect(subscription.cancel_at).toBe(periodEnd);

    subscription.cancel_at = null;
    await sql`update membership_billing set cancel_at=null where user_id=${member}`;
    await changeMemberSuspension(member, actor, true, null);
    await syncSuspendedRenewal(member);
    await sql`insert into membership_declarations (id, kind, name, account_user_id, contract_ref, email, locale)
      values ('itest_removal_cancel', 'cancel', 'Test', ${member}, ${sub}, 'removed@example.com', 'en')`;
    await changeMemberSuspension(member, actor, false, "Resolved");
    await syncSuspendedRenewal(member);
    expect(subscription.cancel_at).toBe(periodEnd);
    await sql`delete from membership_declarations where id='itest_removal_cancel'`;
  });

  it("leaves the refund out of the email when there is none", () => {
    expect(removalEmail(new Date("2027-05-01T10:00:00Z"), 0, null).text).not.toMatch(/refund|Reason/i);
  });
});
