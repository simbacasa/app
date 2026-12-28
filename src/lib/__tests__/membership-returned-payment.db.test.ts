import Stripe from "stripe";
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, createUser, hasTestDatabase, testSql } from "@/test/db-fixtures";
import { POST } from "@/app/api/stripe-webhook/route";
import { endMembershipAfterReturnedPayment, recentReturnedPayments, returnedPaymentEmail } from "../membership-returned-payment";
import { removeMember } from "../member-removal";
import { processRenewalEvent } from "../membership-renewal";

const api = vi.hoisted(() => ({
  subscriptions: { retrieve: vi.fn(), cancel: vi.fn() },
  invoices: { retrieve: vi.fn(), voidInvoice: vi.fn() },
  invoicePayments: { list: vi.fn() },
  refunds: { list: vi.fn(), create: vi.fn() },
  checkout: { sessions: { retrieve: vi.fn() } },
}));
vi.mock("next/server", async (importOriginal) => ({ ...await importOriginal<typeof import("next/server")>(), after: vi.fn() }));
vi.mock("@/lib/stripe-membership", async (importOriginal) => ({
  ...await importOriginal<typeof import("@/lib/stripe-membership")>(), stripe: () => api,
}));

describe.skipIf(!hasTestDatabase)("a membership payment the bank takes back", () => {
  const sql = hasTestDatabase ? testSql() : null!;
  const member = "itest_returned_member";
  const actor = "itest_returned_owner";
  const sub = "sub_returned";
  const day = 86_400_000;
  const startsAt = new Date(Date.now() - 100 * day);
  const endsAt = new Date(startsAt.getTime() + 365 * day);
  const seconds = (date: Date) => Math.floor(date.getTime() / 1000);
  let subscription: Record<string, unknown>;
  const dispute = (changes: object = {}) => ({ id: "dp_returned", object: "dispute", status: "needs_response", amount: 2000,
    payment_intent: "pi_returned", reason: "fraudulent", created: seconds(new Date()) - 5, ...changes }) as unknown as Stripe.Dispute;
  const state = async () => (await sql`select b.status, p.ends_at <= now() as ended, u.is_banned, u.member_status,
      (select count(*)::int from membership_billing_mail m where m.user_id = u.id) as mails,
      (select count(*)::int from membership_billing_events e where e.user_id = u.id and e.kind = 'payment-returned') as events
    from users u join membership_billing b on b.user_id = u.id join publishing_memberships p on p.user_id = u.id where u.id = ${member}`)[0];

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
      values (${member}, 'cus_returned', ${sub}, 'cs_test_returned', 'active', 'returned@example.com', 'en', 'test', now(), 2000, ${startsAt}, ${endsAt})`;
    await sql`insert into membership_billing_events (key, user_id, kind, details) values ('cs_test_returned', ${member}, 'consent', ${sql.json({ attempt: "attempt" })})`;
    await sql`insert into publishing_memberships (user_id, starts_at, ends_at, source, external_ref, amount_cents, currency)
      values (${member}, ${startsAt}, ${endsAt}, 'payment', ${`renewal:${sub}:in_returned`}, 2000, 'eur')`;
    subscription = { id: sub, object: "subscription", customer: "cus_returned", status: "active", cancel_at: null, ended_at: null, schedule: null,
      start_date: seconds(startsAt), metadata: { userId: member, membershipAttempt: "attempt" },
      items: { data: [{ id: "si", current_period_start: seconds(startsAt), current_period_end: seconds(endsAt),
        price: { id: "price", unit_amount: 2000, recurring: { interval: "year" } } }] } };
    api.subscriptions.retrieve.mockImplementation(async () => subscription);
    api.subscriptions.cancel.mockImplementation(async () => subscription = { ...subscription, status: "canceled", ended_at: seconds(new Date()) });
    api.invoicePayments.list.mockResolvedValue({ data: [{ invoice: "in_returned" }] });
    api.checkout.sessions.retrieve.mockResolvedValue({ id: "cs_test_returned", consent: { terms_of_service: "accepted" } });
  });
  afterAll(async () => { vi.unstubAllEnvs(); await cleanup(sql); await sql.end(); });

  it("ends the paid membership once, without a refund, and keeps the account", async () => {
    expect(await endMembershipAfterReturnedPayment(dispute())).toBe(member);
    expect(await endMembershipAfterReturnedPayment(dispute({ status: "under_review" }))).toBeUndefined();
    expect(await state()).toMatchObject({ status: "canceled", ended: true, is_banned: false, member_status: "member", mails: 1, events: 1 });
    expect(api.subscriptions.cancel).toHaveBeenCalledExactlyOnceWith(sub, { invoice_now: false, prorate: false });
    expect(api.refunds.create).not.toHaveBeenCalled();
    expect(await recentReturnedPayments()).toMatchObject([{ userId: member, cents: 2000, endedNow: true, activeAgain: false }]);
    await sql`insert into publishing_memberships (user_id, starts_at, ends_at, source, external_ref) values (${member}, now(), now() + interval '1 year', 'payment', 'renewal:sub_new:in_new')`;
    expect(await recentReturnedPayments()).toMatchObject([{ activeAgain: true }]);
    await sql`delete from publishing_memberships where external_ref = 'renewal:sub_new:in_new'`;
    expect(await recentReturnedPayments(new Date(Date.now() + 15 * day))).toEqual([]);
    const [mail] = await sql`select payload from membership_billing_mail where user_id = ${member}`;
    expect(mail.payload).toMatchObject({ recipient: "returned@example.com", design: { scenario: "payment-returned" } });

    // Stripe confirms the cancellation afterwards, and HQ can still remove the member.
    await processRenewalEvent({ id: "evt_deleted", type: "customer.subscription.deleted", data: { object: subscription } } as never);
    expect(await removeMember(member, actor, "Spam.")).toMatchObject({ cents: 0 });
    expect(api.refunds.create).not.toHaveBeenCalled();
  });

  it("changes nothing for a question from the bank or a payment that isn't a membership", async () => {
    await endMembershipAfterReturnedPayment(dispute({ status: "warning_needs_response" }));
    api.invoicePayments.list.mockResolvedValue({ data: [{ invoice: "in_other" }] });
    await endMembershipAfterReturnedPayment(dispute());
    api.invoicePayments.list.mockResolvedValue({ data: [] });
    await endMembershipAfterReturnedPayment(dispute());
    expect(await state()).toMatchObject({ status: "active", ended: false, mails: 0, events: 0 });
    expect(api.subscriptions.cancel).not.toHaveBeenCalled();
  });

  it("still ends the membership when the bank's question turns into a returned payment", async () => {
    await endMembershipAfterReturnedPayment(dispute({ status: "warning_needs_response" }));
    expect(await endMembershipAfterReturnedPayment(dispute({ created: seconds(new Date()) - 20 * 86_400 }))).toBe(member);
    expect(await state()).toMatchObject({ status: "canceled", ended: true });
  });

  it("works when the member had cancelled and Stripe ends the subscription by itself first", async () => {
    await sql`update membership_billing set cancel_at = ${endsAt} where user_id = ${member}`;
    const created = seconds(new Date()) - 5;
    subscription = { ...subscription, status: "canceled", ended_at: created + 1, cancel_at: seconds(endsAt), cancellation_details: { reason: "payment_disputed" } };
    await processRenewalEvent({ id: "evt_auto", type: "customer.subscription.deleted", data: { object: subscription } } as never);
    expect(await state()).toMatchObject({ status: "canceled", ended: true });
    expect(await endMembershipAfterReturnedPayment(dispute({ created }))).toBe(member);
    expect(await state()).toMatchObject({ mails: 1, events: 1 });
    expect(api.refunds.create).not.toHaveBeenCalled();
  });

  it("only tells HQ when the payment was for an earlier year", async () => {
    await sql`update publishing_memberships set starts_at = ${new Date(startsAt.getTime() - 365 * day)}, ends_at = ${startsAt} where user_id = ${member}`;
    await sql`insert into publishing_memberships (user_id, starts_at, ends_at, source, external_ref, amount_cents, currency)
      values (${member}, ${startsAt}, ${endsAt}, 'payment', ${`renewal:${sub}:in_current`}, 2000, 'eur')`;
    expect(await endMembershipAfterReturnedPayment(dispute())).toBeUndefined();
    expect(api.subscriptions.cancel).not.toHaveBeenCalled();
    expect(await recentReturnedPayments()).toMatchObject([{ endedNow: false }]);
  });

  it.each(["charge.dispute.created", "charge.dispute.funds_withdrawn"])("acts on Stripe's %s message", async (type) => {
    const body = JSON.stringify({ id: "evt_returned", object: "event", type, livemode: false, created: seconds(new Date()), data: { object: dispute() } });
    const signature = new Stripe("sk_test_mock").webhooks.generateTestHeaderString({ payload: body, secret: "whsec_mock" });
    const response = await POST(new Request("http://localhost/api/stripe-webhook", { method: "POST", body, headers: { "stripe-signature": signature } }));
    expect(response.status).toBe(200);
    expect(await state()).toMatchObject({ status: "canceled", ended: true, mails: 1 });
  });

  it("tries again after Stripe couldn't be reached", async () => {
    api.subscriptions.cancel.mockRejectedValueOnce(new Error("offline"));
    await expect(endMembershipAfterReturnedPayment(dispute())).rejects.toThrow("offline");
    expect(await state()).toMatchObject({ status: "active", ended: false, events: 0 });
    expect(await endMembershipAfterReturnedPayment(dispute())).toBe(member);
  });
});

describe("the email about a returned payment", () => {
  it("mentions posts only when there are paid ones", () => {
    const ended = new Date("2026-12-27T12:00:00Z");
    expect(returnedPaymentEmail(ended, 0).text).not.toContain("Your paid posts");
    expect(returnedPaymentEmail(ended, 1).text).toContain("Your paid posts stay online until 3 January 2027.");
  });
});
