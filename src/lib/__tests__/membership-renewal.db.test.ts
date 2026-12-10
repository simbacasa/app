import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import type Stripe from "stripe";
import { cleanup, createUser, hasTestDatabase } from "@/test/db-fixtures";
import { getDb, getSql } from "@/db";
import { hasActiveMembership } from "@/lib/publishing-rights";
import { MEMBERSHIP_TERMS_VERSION } from "@/lib/membership-contract";
import { billingFor, manageRecurringMembership, processRenewalEvent, startRenewalCheckout } from "@/lib/membership-renewal";

const api = vi.hoisted(() => ({
  checkout: { sessions: { retrieve: vi.fn(), create: vi.fn(), expire: vi.fn() } },
  prices: { list: vi.fn(), create: vi.fn() },
  subscriptions: { retrieve: vi.fn(), update: vi.fn() },
  invoices: { retrieve: vi.fn() },
}));
vi.mock("@/lib/stripe-membership", async (importOriginal) => ({
  ...await importOriginal<typeof import("@/lib/stripe-membership")>(), stripe: () => api,
}));

const userId = "itest_recurring_member";
const date = (value: string) => new Date(value);
const seconds = (value: string) => date(value).getTime() / 1000;
const start = seconds("2027-01-01T10:00:00Z");
const renewal = seconds("2028-01-01T10:00:00Z");
const next = seconds("2029-01-01T10:00:00Z");

describe.skipIf(!hasTestDatabase)("recurring billing (database and Stripe fixtures)", () => {
  const sql = getSql();
  let subscription: {
    id: string; metadata: Record<string, string>; status: string; start_date: number; cancel_at: number | null;
    customer: string; items: { data: { id: string; current_period_start: number; current_period_end: number;
      price: { unit_amount: number; recurring: { interval: string } } }[] };
  };
  const checkout = {
    id: "cs_test_renewal", url: "https://checkout.stripe.test/demo", status: "open",
    consent: { terms_of_service: "accepted" },
  };
  const subscriptionEvent = (id: string, type: string, object: unknown) =>
    ({ id, type, livemode: false, data: { object } }) as Stripe.Event;
  const invoice = (id: string, status: string, from: number, until: number) => ({
    id, object: "invoice", status, amount_paid: status === "paid" ? 2500 : 0, currency: "eur",
    billing_reason: from === start ? "subscription_create" : "subscription_cycle",
    parent: { subscription_details: { subscription: "sub_demo" } },
    lines: { data: [{ period: { start: from, end: until }, parent: { subscription_item_details: {
      subscription_item: "si_demo", proration: false,
    } } }] },
  });

  beforeAll(async () => {
    await cleanup(sql);
    await createUser(sql, userId);
    vi.stubEnv("MEMBERSHIP_RENEWAL_TEST", "1");
    vi.stubEnv("STRIPE_SECRET_KEY", "sk_test_mock");
    vi.stubEnv("STRIPE_WEBHOOK_SECRET", "whsec_mock");
    vi.stubEnv("STRIPE_MEMBERSHIP_PRODUCT", "prod_mock");
    subscription = {
      id: "sub_demo", customer: "cus_demo", metadata: {}, status: "active", start_date: start, cancel_at: null,
      items: { data: [{ id: "si_demo", current_period_start: start, current_period_end: renewal,
        price: { unit_amount: 2500, recurring: { interval: "year" } } }] },
    };
    api.checkout.sessions.create.mockImplementation(async (params) => {
      subscription.metadata = params.subscription_data.metadata;
      return checkout;
    });
    api.checkout.sessions.retrieve.mockResolvedValue(checkout);
    api.prices.list.mockResolvedValue({ data: [] });
    api.prices.create.mockImplementation(async (params) => ({ id: `price_${params.unit_amount}` }));
    api.subscriptions.retrieve.mockImplementation(async () => subscription);
    api.subscriptions.update.mockImplementation(async (_id, params) => {
      subscription = { ...subscription, items: { data: [{ ...subscription.items.data[0], price: {
        ...subscription.items.data[0].price, unit_amount: params.items ? Number(params.items[0].price.split("_")[1]) : subscription.items.data[0].price.unit_amount,
      } }] }, cancel_at: params.cancel_at === "" ? null : params.cancel_at ?? subscription.cancel_at };
      return subscription;
    });
  });
  afterAll(async () => { vi.unstubAllEnvs(); await cleanup(sql); await sql.end(); });

  it("requires consent, creates one annual Checkout and activates only from a paid invoice", async () => {
    await expect(startRenewalCheckout(userId, 2500, "test@example.com", "de", false)).rejects.toThrow("consent");
    expect(api.checkout.sessions.create).not.toHaveBeenCalled();
    await startRenewalCheckout(userId, 2500, "test@example.com", "de", MEMBERSHIP_TERMS_VERSION);
    await startRenewalCheckout(userId, 2500, "test@example.com", "de", MEMBERSHIP_TERMS_VERSION);
    expect(api.checkout.sessions.create).toHaveBeenCalledTimes(1);
    expect(api.checkout.sessions.create.mock.calls[0][0]).toMatchObject({
      mode: "subscription", consent_collection: { terms_of_service: "required" },
    });
    expect(await hasActiveMembership(getDb(), userId, new Date(start * 1000))).toBe(false);

    const paid = invoice("in_initial", "paid", start, renewal);
    api.invoices.retrieve.mockResolvedValue(paid);
    const event = subscriptionEvent("evt_paid", "invoice.paid", paid);
    await processRenewalEvent(event);
    await processRenewalEvent(event);
    expect(await hasActiveMembership(getDb(), userId, new Date(start * 1000))).toBe(true);
    expect(await sql`select id from publishing_memberships where user_id = ${userId}`).toHaveLength(1);
    await expect(startRenewalCheckout(userId, 2500, "test@example.com", "de", MEMBERSHIP_TERMS_VERSION)).rejects.toThrow("alreadySubscribed");
  });

  it("changes the next amount without proration or resetting the date and supports cancellation reversal", async () => {
    vi.setSystemTime(date("2027-02-01T10:00:00Z"));
    try {
      await manageRecurringMembership(userId, { kind: "amount", cents: 5000 });
      await manageRecurringMembership(userId, { kind: "amount", cents: 1000 });
      expect(api.subscriptions.update.mock.calls.at(-1)?.[1]).toMatchObject({ proration_behavior: "none", items: [{ price: "price_1000" }] });
      expect((await billingFor(userId))?.renewalAt).toEqual(new Date(renewal * 1000));
      expect((await billingFor(userId))?.contributionCents).toBe(1000);
      await manageRecurringMembership(userId, { kind: "cancel" });
      expect((await billingFor(userId))?.cancelAt).toEqual(new Date(renewal * 1000));
      await manageRecurringMembership(userId, { kind: "reactivate" });
      expect((await billingFor(userId))?.cancelAt).toBeNull();
    } finally { vi.useRealTimers(); }
  });

  it("keeps grace tied to the original due date and restores publishing on payment", async () => {
    subscription.status = "past_due";
    subscription.items.data[0].current_period_start = renewal;
    subscription.items.data[0].current_period_end = next;
    const failure = invoice("in_renewal", "open", renewal, next);
    api.invoices.retrieve.mockResolvedValue(failure);
    await processRenewalEvent(subscriptionEvent("evt_failed", "invoice.payment_failed", failure));
    await processRenewalEvent(subscriptionEvent("evt_retried", "invoice.payment_failed", failure));
    expect((await billingFor(userId))?.graceUntil).toEqual(date("2028-01-15T10:00:00Z"));
    expect(await hasActiveMembership(getDb(), userId, date("2028-01-14T12:00:00Z"))).toBe(true);
    expect(await hasActiveMembership(getDb(), userId, date("2028-01-15T12:00:00Z"))).toBe(false);

    subscription.status = "active";
    const paid = { ...invoice("in_renewal", "paid", renewal, next), amount_paid: 1000 };
    api.invoices.retrieve.mockResolvedValue(paid);
    await processRenewalEvent(subscriptionEvent("evt_recovered", "invoice.paid", paid));
    expect(await hasActiveMembership(getDb(), userId, date("2028-01-15T12:00:00Z"))).toBe(true);
    expect((await billingFor(userId))?.graceUntil).toBeNull();
  });
  it("accepts a signed-out withdrawal and returns the original declaration on retry", async () => {
    const { POST } = await import("@/app/api/membership/declarations/route");
    const payload = {
      kind: "withdraw", name: "Test Member", email: "fixture@example.com",
      contractRef: "in_test_fixture", locale: "de",
    };
    vi.stubEnv("RESEND_API_KEY", "");
    const submit = () => POST(new Request("http://localhost/api/membership/declarations", {
      method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(payload),
    }));
    try {
      const first = await submit();
      expect(first.status).toBe(200);
      const receipt = await first.json();
      expect(receipt.receipt).toContain("Widerruf");
      expect(receipt.receipt).toContain("in_test_fixture");
      expect(await (await submit()).json()).toEqual(receipt);
      expect(await sql`select id from membership_declarations where contract_ref = ${payload.contractRef}`).toHaveLength(1);
    } finally {
      await sql`delete from membership_declarations where contract_ref = ${payload.contractRef}`;
    }
  });

});
