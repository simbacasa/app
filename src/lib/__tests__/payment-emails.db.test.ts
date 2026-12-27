import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type Stripe from "stripe";
import { cleanup, createUser, hasTestDatabase, testSql } from "@/test/db-fixtures";

const pending = vi.hoisted(() => [] as Promise<unknown>[]);
const api = vi.hoisted(() => ({
  checkout: { sessions: { retrieve: vi.fn() } },
  subscriptions: { retrieve: vi.fn(), list: vi.fn() },
  invoices: { retrieve: vi.fn(), listLineItems: vi.fn(() => ({ autoPagingToArray: async () => [] })) },
  creditNotes: { list: vi.fn(() => ({ autoPagingToArray: async () => [] })) },
}));
const event = vi.hoisted(() => ({ next: null as unknown }));
vi.mock("next/server", async original => ({
  ...await original<typeof import("next/server")>(), after: (run: () => Promise<unknown>) => { pending.push(run()); },
}));
vi.mock("@/lib/stripe-membership", async original => ({
  ...await original<typeof import("../stripe-membership")>(), stripe: () => api, verifyWebhook: async () => event.next,
}));
vi.mock("@/lib/bot", async original => ({ ...await original<typeof import("../bot")>(), onCommunityActivated: vi.fn() }));

import { POST } from "@/app/api/stripe-webhook/route";
import { queueCardExpiryEmails } from "../card-expiry";
import { JOINING_PURPOSE } from "../community-joining";
import { sendMembershipMail } from "../membership-mail";

type Sent = { to: { email_address: { address: string } }[]; subject: string; textbody: string; htmlbody: string;
  attachments?: { name: string; mime_type: string; content: string }[] };
const seconds = (value: string) => Date.parse(value) / 1000;

describe.skipIf(!hasTestDatabase)("payment receipts and expiring cards (database, fake Stripe and mail)", () => {
  const db = hasTestDatabase ? testSql() : null!;
  const member = "itest_receipt_member";
  const joiner = "itest_receipt_joiner";
  const start = seconds("2027-01-15T10:00:00Z");
  const renewal = seconds("2028-01-15T10:00:00Z");
  const next = seconds("2029-01-15T10:00:00Z");
  const sent: Sent[] = [];
  let subscription: Record<string, unknown> & { status: string; items: { data: Record<string, unknown>[] } };

  const invoice = (id: string, number: string | null, from: number, until: number, extra = {}) => ({
    id, number, object: "invoice", customer: "cus_receipt", status: "paid", livemode: false, amount_paid: 3000, amount_remaining: 0,
    subtotal: 3000, total: 3000, currency: "eur", created: from, status_transitions: { paid_at: from },
    billing_reason: from === start ? "subscription_create" : "subscription_cycle",
    parent: { subscription_details: { subscription: "sub_receipt" } },
    lines: { data: [{ period: { start: from, end: until }, parent: { subscription_item_details: {
      subscription_item: "si_receipt", subscription: "sub_receipt", proration: false } } }] }, ...extra,
  });
  async function webhook(id: string, type: string, object: unknown) {
    event.next = { id, type, created: start, livemode: false, data: { object } };
    expect((await POST(new Request("https://x/api/stripe-webhook", { method: "POST", body: "{}" }))).status).toBe(200);
    await Promise.all(pending.splice(0));
  }
  async function pay(id: string, bill: ReturnType<typeof invoice>) {
    api.invoices.retrieve.mockResolvedValue(bill);
    await webhook(id, "invoice.paid", bill);
  }

  // Dispatch records outlive their member, so an earlier run would count as already sent.
  const forgetDispatches = () => db`delete from billing_email_dispatches where key ~ 'sub_receipt|in_(second|third)$|cs_test_joining$'`;
  beforeAll(async () => {
    await cleanup(db);
    await forgetDispatches();
    for (const [name, value] of Object.entries({ MEMBERSHIP_PAYMENTS: "sandbox", STRIPE_SECRET_KEY: "sk_test_mock",
      STRIPE_WEBHOOK_SECRET: "whsec_mock", STRIPE_MEMBERSHIP_PRODUCT: "prod_mock", ZEPTOMAIL_SEND_TOKEN: "synthetic",
      APP_ENV: "staging", VERCEL_ENV: "preview", TELEGRAM_BOT_TOKEN: "", BETTER_AUTH_URL: "https://simbacasa.com" })) vi.stubEnv(name, value);
    vi.stubGlobal("fetch", vi.fn(async (_url: string, init: RequestInit) => {
      sent.push(JSON.parse(String(init.body)));
      return Response.json({ request_id: "synthetic" });
    }));
    await createUser(db, member);
    await createUser(db, joiner);
    await db`insert into membership_billing (user_id, checkout_id, status, email, locale, consent_version, consent_at, contribution_cents)
      values (${member}, 'cs_test_receipt', 'pending', '', 'en', 'v', now(), 3000)`;
    await db`insert into membership_billing_events (key, user_id, kind, details) values ('cs_test_receipt', ${member}, 'renewal-consent',
      ${db.json({ attempt: "try", version: "Membership Terms", terms: "Scope\nThe terms." })})`;
    subscription = { id: "sub_receipt", customer: "cus_receipt", metadata: { userId: member, membershipAttempt: "try" }, status: "active",
      start_date: start, cancel_at: null, cancel_at_period_end: false,
      items: { data: [{ id: "si_receipt", current_period_start: start, current_period_end: renewal,
        price: { id: "price", unit_amount: 3000, recurring: { interval: "year" } } }] } };
    api.subscriptions.retrieve.mockImplementation(async () => subscription);
    api.checkout.sessions.retrieve.mockResolvedValue({ id: "cs_test_receipt", consent: { terms_of_service: "accepted" },
      client_reference_id: member, customer: "cus_receipt", customer_details: { email: "member@example.com" } });
  });
  beforeEach(() => { sent.length = 0; });
  afterAll(async () => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); await forgetDispatches(); await cleanup(db); await db.end(); });

  it("puts the first invoice in the contract email instead of sending a second one", async () => {
    const first = invoice("in_first", "SC-0001", start, renewal);
    await pay("evt_first", first);
    await pay("evt_first_again", first);
    expect(sent).toHaveLength(1);
    expect(sent[0].subject).toBe("Your membership is confirmed");
    expect(sent[0].textbody).toContain("Your invoice SC-0001 is attached.");
    expect(sent[0].htmlbody).toContain("SC-0001 (attached)");
    expect(sent[0].attachments).toEqual([expect.objectContaining({ name: "SimbaCasa-sandbox-invoice-SC-0001.pdf", mime_type: "application/pdf" })]);
    expect(Buffer.from(sent[0].attachments![0].content, "base64").subarray(0, 5).toString()).toBe("%PDF-");
  });

  it("sends one receipt with the invoice for a renewal", async () => {
    Object.assign(subscription.items.data[0], { current_period_start: renewal, current_period_end: next });
    const second = invoice("in_second", "SC-0002", renewal, next);
    await pay("evt_second", second);
    await pay("evt_second_again", second);
    expect(sent.map(mail => mail.subject)).toEqual(["Your membership receipt"]);
    expect(sent[0].to[0].email_address.address).toBe("member@example.com");
    expect(sent[0].textbody).toContain("We received your contribution of €30 on 15 January 2028. Your membership now runs until 15 January 2029."
      + "\n\nYour invoice SC-0002 is attached.");
    expect(sent[0].attachments).toHaveLength(1);
  });

  it("adds the receipt to the email about a payment that went through late", async () => {
    const after = seconds("2030-01-15T10:00:00Z");
    Object.assign(subscription.items.data[0], { current_period_start: next, current_period_end: after });
    await db`update membership_billing set failed_invoice_id='in_third', failed_period_at=now() where user_id=${member}`;
    await pay("evt_third", invoice("in_third", "SC-0003", next, after));
    expect(sent.map(mail => mail.subject)).toEqual(["Your membership payment went through"]);
    expect(sent[0].textbody).toMatch(/continues\.\n\nWe received your contribution of €30 .*\n\nYour invoice SC-0003 is attached\.\n\nhttps:/);
    expect(sent[0].attachments).toHaveLength(1);
  });

  it("holds the joining receipt back until Stripe has finished the invoice", async () => {
    const approval = new Date("2027-01-15T08:00:00Z");
    await db`update users set community_activation_required=true, account_email_required=true, account_email_verified_at=now(),
      community_entry_source='telegram', join_requested_at=${approval}, community_approved_at=${approval}, member_status='member' where id=${joiner}`;
    await db`insert into community_joining_payments (user_id, checkout_id, approval_at) values (${joiner}, 'cs_test_joining', ${approval})`;
    const session = { id: "cs_test_joining", client_reference_id: joiner, payment_intent: "pi_joining", mode: "payment", payment_status: "paid",
      currency: "eur", amount_total: 500, invoice: null as string | null, customer_details: { email: "Joiner@example.com" },
      metadata: { purpose: JOINING_PURPOSE, approval: approval.toISOString(), joiningAmount: "500" } };
    api.checkout.sessions.retrieve.mockImplementation(async () => session);
    await webhook("evt_joining", "checkout.session.completed", session);
    expect(sent).toEqual([]);

    session.invoice = "in_joining";
    await pay("evt_joining_invoice", invoice("in_joining", "SC-0004", start, start, { amount_paid: 500, parent: null,
      metadata: { purpose: JOINING_PURPOSE, userId: joiner } }));
    expect(sent.map(mail => mail.subject)).toEqual(["Your contribution receipt"]);
    expect(sent[0].to[0].email_address.address).toBe("joiner@example.com");
    expect(sent[0].textbody).toContain("one-time joining contribution of €5 on 15 January 2027");
    expect(sent[0].attachments).toHaveLength(1);
    await sendMembershipMail(new Date(), joiner);
    expect(sent).toHaveLength(1);
  });

  describe("an expiring card", () => {
    const now = new Date("2029-12-05T07:00:00Z");
    const card = (month: number, year: number, extra = {}) => ({ id: "pm_card", card: { last4: "4242", exp_month: month, exp_year: year, wallet: null, ...extra } });
    const stripeHas = (...subscriptions: unknown[]) => api.subscriptions.list.mockReturnValue(subscriptions as unknown as Stripe.ApiListPromise<Stripe.Subscription>);
    const own = (method: unknown, extra = {}) => ({ ...subscription, customer: { invoice_settings: { default_payment_method: null } }, default_payment_method: method, ...extra });
    const queued = () => db`select key from membership_billing_mail where kind='card-expiring' and sent_at is null`;

    it("leaves members alone when nothing is wrong", async () => {
      for (const subscriptions of [
        [own(card(1, 2030))], // still works on the renewal date
        [own(card(12, 2030))],
        [own(card(11, 2029))], // already expired
        [own(card(12, 2029), { cancel_at: next })],
        [own(card(12, 2029, { wallet: { type: "apple_pay" } }))],
        [own({ id: "pm_sepa", sepa_debit: {} })],
        [own(card(12, 2029), { metadata: {} })], // not a SimbaCasa subscription
      ]) {
        stripeHas(...subscriptions);
        expect(await queueCardExpiryEmails(now)).toBe(0);
      }
      expect(await queued()).toEqual([]);
    });

    it("drops a waiting email once the card is replaced", async () => {
      stripeHas(own(card(12, 2029)));
      expect(await queueCardExpiryEmails(now)).toBe(1);
      expect(await queued()).toHaveLength(1);
      await sendMembershipMail(now, member);
      expect(sent).toEqual([]);
      stripeHas(own({ ...card(12, 2034), id: "pm_new" }));
      await queueCardExpiryEmails(now);
      expect(await queued()).toEqual([]);
    });

    it("writes once, also when the card is saved on the customer", async () => {
      stripeHas(own(null, { customer: { invoice_settings: { default_payment_method: card(12, 2029) } } }));
      for (let day = 0; day < 2; day++) {
        await queueCardExpiryEmails(now);
        await sendMembershipMail(now);
      }
      expect(sent.map(mail => mail.subject)).toEqual(["Your saved card expires soon"]);
      expect(sent[0].textbody).toContain("ending in 4242, expires at the end of December 2029. Your membership renews on 15 January 2030.");
      expect(sent[0].htmlbody).toContain('href="https://simbacasa.com/profile/membership"');
      expect(sent[0].attachments).toBeUndefined();
    });
  });
});
