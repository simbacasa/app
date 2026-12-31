import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import type Stripe from "stripe";
import { cleanup, createListing, createRequest, createUser, hasTestDatabase } from "@/test/db-fixtures";
import { getDb, getSql } from "@/db";
import { hasActiveMembership } from "@/lib/publishing-rights";
import { ANNUAL_CHANGE_CONSENT_VERSION, MEMBERSHIP_TERMS_VERSION } from "@/lib/membership-contract";
import { dispatchMembershipNotices } from "@/lib/telegram-membership";
import { billingFor, closeUnpaidRenewals, manageRecurringMembership, processRenewalEvent, startRenewalCheckout } from "@/lib/membership-renewal";

const api = vi.hoisted(() => ({
  checkout: { sessions: { retrieve: vi.fn(), create: vi.fn(), expire: vi.fn() } },
  prices: { list: vi.fn(), create: vi.fn() },
  products: { retrieve: vi.fn() },
  customers: { retrieve: vi.fn() },
  subscriptionSchedules: { create: vi.fn(), update: vi.fn(), retrieve: vi.fn(), release: vi.fn() },
  subscriptions: { retrieve: vi.fn(), update: vi.fn(), cancel: vi.fn() },
  invoices: { retrieve: vi.fn(), voidInvoice: vi.fn() },
  invoicePayments: { list: vi.fn() },
  refunds: { list: vi.fn(), create: vi.fn() },
  creditNotes: { list: vi.fn().mockReturnValue([]), create: vi.fn(), preview: vi.fn() },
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
    customer: string; collection_method: "charge_automatically"; automatic_tax: { enabled: boolean }; schedule: string | null;
    items: { data: { id: string; current_period_start: number; current_period_end: number;
      price: { id: string; unit_amount: number; recurring: { interval: string } } }[] };
  };
  const checkout = {
    id: "cs_test_renewal", url: "https://checkout.stripe.test/demo", status: "open",
    consent: { terms_of_service: "accepted" }, locale: "de",
    metadata: {} as Record<string, string>,
    custom_text: undefined as Stripe.Checkout.Session["custom_text"] | undefined,
    consent_collection: undefined as Stripe.Checkout.Session["consent_collection"] | undefined,
  };
  const subscriptionEvent = (id: string, type: string, object: unknown) =>
    ({ id, type, livemode: false, data: { object } }) as Stripe.Event;
  const invoice = (id: string, status: string, from: number, until: number, subscriptionId = "sub_demo") => ({
    id, object: "invoice", customer: "cus_demo", status, amount_paid: status === "paid" ? 2500 : 0, currency: "eur",
    billing_reason: from === start ? "subscription_create" : "subscription_cycle",
    parent: { subscription_details: { subscription: subscriptionId } },
    lines: { data: [{ period: { start: from, end: until }, parent: { subscription_item_details: {
      subscription_item: "si_demo", subscription: subscriptionId, proration: false,
    } } }] },
  });

  beforeAll(async () => {
    await cleanup(sql);
    await createUser(sql, userId);
    vi.stubEnv("MEMBERSHIP_PAYMENTS", "sandbox");
    vi.stubEnv("STRIPE_SECRET_KEY", "sk_test_mock");
    vi.stubEnv("STRIPE_WEBHOOK_SECRET", "whsec_mock");
    vi.stubEnv("STRIPE_MEMBERSHIP_PRODUCT", "prod_mock");
    subscription = {
      id: "sub_demo", customer: "cus_demo", metadata: {}, status: "active", start_date: start, cancel_at: null,
      collection_method: "charge_automatically", automatic_tax: { enabled: false }, schedule: null,
      items: { data: [{ id: "si_demo", current_period_start: start, current_period_end: renewal,
        price: { id: "price_2500", unit_amount: 2500, recurring: { interval: "year" } } }] },
    };
    api.checkout.sessions.create.mockImplementation(async (params) => {
      checkout.metadata = params.metadata;
      checkout.locale = params.locale;
      checkout.custom_text = params.custom_text;
      checkout.consent_collection = params.consent_collection;
      subscription.metadata = params.subscription_data.metadata;
      return checkout;
    });
    api.checkout.sessions.retrieve.mockResolvedValue(checkout);
    api.prices.list.mockResolvedValue({ data: [] });
    api.products.retrieve.mockResolvedValue({ active: true, name: "SimbaCasa Monthly Membership" });
    vi.stubEnv("STRIPE_MEMBERSHIP_TAX_CODE", "");
    api.prices.create.mockImplementation(async (params) => ({ id: `price_${params.unit_amount}` }));
    const schedule = { id: "sub_sched_demo", metadata: { simbacasaMembership: "sub_demo" },
      current_phase: { start_date: start }, phases: [{ start_date: start }] };
    api.subscriptionSchedules.create.mockImplementation(async () => {
      subscription.schedule = schedule.id;
      return schedule;
    });
    api.subscriptionSchedules.retrieve.mockResolvedValue(schedule);
    api.subscriptionSchedules.release.mockImplementation(async () => { subscription.schedule = null; });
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
    await expect(startRenewalCheckout(userId, 2000, "de", false)).rejects.toThrow("consent");
    await expect(startRenewalCheckout(userId, 1999, "de", MEMBERSHIP_TERMS_VERSION)).rejects.toThrow("amountError");
    await expect(startRenewalCheckout(userId, 2001, "de", MEMBERSHIP_TERMS_VERSION)).rejects.toThrow("amountError");
    await expect(startRenewalCheckout(userId, 500, "de", MEMBERSHIP_TERMS_VERSION, "month")).rejects.toThrow("amountError");
    expect(api.checkout.sessions.create).not.toHaveBeenCalled();
    await Promise.all([
      startRenewalCheckout(userId, 2000, "de", MEMBERSHIP_TERMS_VERSION),
      startRenewalCheckout(userId, 2000, "de", MEMBERSHIP_TERMS_VERSION),
    ]);
    expect(api.checkout.sessions.create).toHaveBeenCalledTimes(1);
    expect(api.checkout.sessions.create.mock.calls[0][0]).toMatchObject({
      mode: "subscription", locale: "de", consent_collection: { terms_of_service: "required" },
      automatic_tax: { enabled: true },
    });
    expect(api.checkout.sessions.create.mock.calls[0][0]).not.toHaveProperty("customer_email");
    expect((await billingFor(userId))?.email).toBe("");
    expect(api.prices.create).toHaveBeenCalledWith(
      expect.objectContaining({ unit_amount: 2000, tax_behavior: "inclusive", recurring: { interval: "year" } }),
      expect.any(Object),
    );
    expect(await hasActiveMembership(getDb(), userId, new Date(start * 1000))).toBe(false);

    const paid = { ...invoice("in_initial", "paid", start, renewal), amount_paid: 2000, total: 2000, total_excluding_tax: 1681, total_taxes: [{ amount: 319 }] };
    api.invoices.retrieve.mockResolvedValue(paid);
    const event = subscriptionEvent("evt_paid", "invoice.paid", paid);
    const previousItems = subscription.items;
    subscription.items = { data: [{ ...previousItems.data[0], id: "si_replacement", current_period_start: renewal }] };
    const previousLine = paid.lines.data[0];
    api.invoices.retrieve.mockResolvedValue({
      ...paid, lines: { data: [{ ...previousLine, parent: { subscription_item_details: {
        ...previousLine.parent.subscription_item_details, subscription: undefined,
      } } }] },
    });
    await processRenewalEvent(subscriptionEvent("evt_checkout_async", "checkout.session.async_payment_succeeded", {
      ...checkout, customer_details: { email: "billing@example.com" }, object: "checkout.session", subscription: "sub_demo", payment_status: "paid", invoice: paid.id,
    }));
    await processRenewalEvent(event);
    expect(await sql`select id from publishing_memberships where user_id = ${userId}`).toHaveLength(0);
    api.invoices.retrieve.mockResolvedValue(paid);
    await processRenewalEvent(event);
    await processRenewalEvent(event);
    subscription.items = previousItems;
    expect((await billingFor(userId))?.email).toBe("billing@example.com");
    expect(await hasActiveMembership(getDb(), userId, new Date(start * 1000))).toBe(true);
    expect(await sql`select id from publishing_memberships where user_id = ${userId}`).toHaveLength(1);
    expect(await sql`select details->>'notice' as notice from membership_billing_events
      where user_id=${userId} and kind='telegram-membership'`).toEqual([{ notice: "paid" }]);
    expect(await sql`select details from membership_billing_events where key = 'membership-invoice:in_initial'`).toEqual([{
      details: { category: "membership_revenue", invoiceId: "in_initial", currency: "eur", grossCents: 2000, netCents: 1681, vatCents: 319 },
    }]);
    const outbox = await sql`select key, kind, payload from membership_billing_mail where user_id = ${userId}`;
    expect(outbox).toEqual([expect.objectContaining({ key: "contract:sub_demo", kind: "contract",
      payload: expect.objectContaining({ text: expect.stringContaining("Anbieterin und Geltungsbereich") }),
    })]);
    await expect(startRenewalCheckout(userId, 2000, "de", MEMBERSHIP_TERMS_VERSION)).rejects.toThrow("alreadySubscribed");
  });

  it("keeps a portal email update private and does not restore the original Checkout address on retry", async () => {
    const { syncBillingEmail } = await import("@/lib/membership-renewal");
    const [account] = await sql`select email from users where id = ${userId}`;
    api.customers.retrieve.mockResolvedValueOnce({ id: "cus_demo", email: " New-Billing@example.com ", livemode: false });
    expect(await syncBillingEmail("cus_demo")).toBe(userId);
    expect((await billingFor(userId))?.email).toBe("new-billing@example.com");
    await processRenewalEvent(subscriptionEvent("evt_checkout_copy", "checkout.session.completed", {
      ...checkout, object: "checkout.session", customer: "cus_demo", subscription: "sub_demo",
      customer_details: { email: "billing@example.com" },
    }));
    expect((await billingFor(userId))?.email).toBe("new-billing@example.com");
    expect(await sql`select email from users where id = ${userId}`).toEqual([account]);
    expect(await syncBillingEmail("cus_unrelated")).toBeUndefined();
    api.customers.retrieve.mockResolvedValueOnce({ id: "cus_demo", email: "billing@example.com", livemode: false });
    await syncBillingEmail("cus_demo");
  });

  it("schedules a new annual amount at renewal and supports cancellation reversal", async () => {
    vi.setSystemTime(date("2027-01-15T10:00:00Z"));
    try {
      await expect(manageRecurringMembership(userId, { kind: "amount", cents: 500, interval: "month" })).rejects.toThrow("amountError");
      const consent = { version: ANNUAL_CHANGE_CONSENT_VERSION, amountCents: 3000, renewalAt: new Date(renewal * 1000).toISOString(), locale: "en" as const };
      const scheduleWrites = api.subscriptionSchedules.update.mock.calls.length;
      await expect(manageRecurringMembership(userId, { kind: "amount", cents: 3000 })).rejects.toThrow("consent");
      await expect(manageRecurringMembership(userId, { kind: "amount", cents: 3000,
        consent: { ...consent, renewalAt: new Date(next * 1000).toISOString() },
      })).rejects.toThrow("renewalChanged");
      await expect(manageRecurringMembership(userId, { kind: "amount", cents: 4200, consent })).rejects.toThrow("consent");
      expect(api.subscriptionSchedules.update).toHaveBeenCalledTimes(scheduleWrites);
      await manageRecurringMembership(userId, { kind: "amount", cents: 3000, interval: "year", consent });
      expect(api.subscriptionSchedules.update.mock.calls.at(-1)?.[1]).toMatchObject({
        proration_behavior: "none",
        phases: [{ end_date: renewal }, { start_date: renewal, duration: { interval: "year", interval_count: 1 }, items: [{ price: "price_3000" }] }],
      });
      expect((await billingFor(userId))?.billingInterval).toBe("year");
      const directUpdates = api.subscriptions.update.mock.calls.length;
      const checkouts = api.checkout.sessions.create.mock.calls.length;
      await manageRecurringMembership(userId, { kind: "amount", cents: 4200, consent: { ...consent, amountCents: 4200 } });
      expect(api.subscriptionSchedules.update.mock.calls.at(-1)?.[1]).toMatchObject({
        proration_behavior: "none",
        phases: [{ proration_behavior: "none" }, { proration_behavior: "none", start_date: renewal, items: [{ price: "price_4200" }] }],
      });
      const changes = await sql`select details from membership_billing_events where kind='amount' and user_id=${userId}`;
      expect(changes).toContainEqual({ details: {
        cents: 4200, interval: "year", subscriptionId: "sub_demo", effectiveAt: new Date(renewal * 1000).toISOString(),
        consentVersion: ANNUAL_CHANGE_CONSENT_VERSION, locale: "en", consentText: "I agree to pay €42 per year from 1 January 2028 until I cancel.",
      } });
      expect(api.subscriptions.update).toHaveBeenCalledTimes(directUpdates);
      expect(api.checkout.sessions.create).toHaveBeenCalledTimes(checkouts);
      const samePrice = { id: "price_2000", active: true, product: "prod_mock", unit_amount: 2000, currency: "eur",
        billing_scheme: "per_unit", tax_behavior: "inclusive", recurring: { interval: "year", interval_count: 1, usage_type: "licensed" } };
      api.prices.list.mockResolvedValueOnce({ data: [samePrice] });
      const pricesCreated = api.prices.create.mock.calls.length;
      await manageRecurringMembership(userId, { kind: "amount", cents: 2000, consent: { ...consent, amountCents: 2000 } });
      expect(api.prices.create).toHaveBeenCalledTimes(pricesCreated);
      expect(api.prices.list).toHaveBeenCalledWith({ lookup_keys: ["simbacasa_annual_20"], active: true, limit: 1 });
      expect(api.subscriptionSchedules.update.mock.calls.at(-1)?.[1]).toMatchObject({
        proration_behavior: "none",
        phases: [{ end_date: renewal }, { start_date: renewal, items: [{ price: "price_2000" }] }],
      });
      expect((await billingFor(userId))?.renewalAt).toEqual(new Date(renewal * 1000));
      expect((await billingFor(userId))?.contributionCents).toBe(2500);
      expect(await sql`select amount_cents from publishing_memberships where user_id = ${userId}`).toEqual([{ amount_cents: 2000 }]);
      await manageRecurringMembership(userId, { kind: "cancel" });
      expect((await billingFor(userId))?.cancelAt).toEqual(new Date(renewal * 1000));
      await manageRecurringMembership(userId, { kind: "reactivate" });
      expect((await billingFor(userId))?.cancelAt).toBeNull();
    } finally { vi.useRealTimers(); }
  });

  it("retries a confirmed cancellation after provider failure when the receipt email was corrected", async () => {
    const { retryDeclarationConfirmations } = await import("@/lib/membership-declaration");
    const id = "itest-confirmed-cancellation";
    const submittedAt = date("2027-01-15T10:00:00Z");
    vi.setSystemTime(submittedAt);
    try {
      await sql`insert into membership_declarations (id,kind,name,contract_ref,email,locale,account_user_id,submitted_at,confirmed_at)
        values (${id},'cancel','Test member','sub_demo','corrected@example.com','en',${userId},${submittedAt.toISOString()}::timestamptz,${submittedAt.toISOString()}::timestamptz)`;
      api.subscriptions.update.mockRejectedValueOnce(new Error("Stripe temporarily unavailable"));
      await retryDeclarationConfirmations();
      const [pending] = await sql`select effective_at, submitted_at from membership_declarations where id = ${id}`;
      expect(pending.effective_at).toBeNull();
      expect(new Date(pending.submitted_at)).toEqual(submittedAt);
      await retryDeclarationConfirmations();
      const [processed] = await sql`select effective_at, submitted_at from membership_declarations where id = ${id}`;
      expect(processed.effective_at).toBeTruthy();
      expect(new Date(processed.effective_at)).toEqual(date("2028-01-01T10:00:00Z"));
      expect(new Date(processed.submitted_at)).toEqual(submittedAt);
      await manageRecurringMembership(userId, { kind: "reactivate" });
    } finally {
      vi.useRealTimers();
      await sql`delete from membership_declarations where id = ${id}`;
    }
  });

  it("keeps payment retry status separate from publishing and restores publishing on payment", async () => {
    subscription.status = "past_due";
    subscription.items.data[0].current_period_start = renewal;
    subscription.items.data[0].current_period_end = next;
    const authentication = {
      ...invoice("in_action", "open", renewal, next),
      payments: { data: [{ status: "open", payment: { payment_intent: { status: "requires_action" } } }] },
    };
    api.invoices.retrieve.mockResolvedValue(authentication);
    await processRenewalEvent(subscriptionEvent("evt_action_failed", "invoice.payment_failed", authentication));
    await processRenewalEvent(subscriptionEvent("evt_action_required", "invoice.payment_action_required", authentication));
    expect(await sql`select payload->'design'->>'scenario' as scenario from membership_billing_mail where key = 'failed:in_action'`)
      .toEqual([{ scenario: "renewal-confirmation-required" }]);
    expect(await sql`select key from membership_billing_events where key = 'telegram:failed:in_action'`).toEqual([]);

    const failure = invoice("in_renewal", "open", renewal, next);
    api.invoices.retrieve.mockResolvedValue(failure);
    await processRenewalEvent(subscriptionEvent("evt_failed", "invoice.payment_failed", failure));
    await processRenewalEvent(subscriptionEvent("evt_retried", "invoice.payment_failed", failure));
    expect((await billingFor(userId))?.graceUntil).toEqual(date("2028-01-15T10:00:00Z"));
    expect(await hasActiveMembership(getDb(), userId, date("2028-01-14T12:00:00Z"))).toBe(false);
    expect(await hasActiveMembership(getDb(), userId, date("2028-01-15T12:00:00Z"))).toBe(false);

    subscription.status = "active";
    const paid = { ...invoice("in_renewal", "paid", renewal, next), amount_paid: 2000 };
    api.invoices.retrieve.mockResolvedValue(paid);
    await processRenewalEvent(subscriptionEvent("evt_recovered", "invoice.paid", paid));
    expect(await hasActiveMembership(getDb(), userId, date("2028-01-15T12:00:00Z"))).toBe(true);
    expect((await billingFor(userId))?.graceUntil).toBeNull();
    await dispatchMembershipNotices(userId);
    expect(await sql`select payload->'design'->>'scenario' as scenario from membership_billing_mail
      where user_id=${userId} and key like '%recovered:in_renewal'`).toEqual([{ scenario: "renewal-recovered" }]);
    expect(await sql`select details->>'notice' as notice from membership_billing_events
      where user_id=${userId} and key in ('telegram:failed:in_renewal', 'telegram:recovered:in_renewal') order by key`)
      .toEqual([{ notice: "failed" }, { notice: "recovered" }]);
  });
  it("has Stripe keep the card that worked for the next renewal, without holding up the payment", async () => {
    const setting = { payment_settings: { save_default_payment_method: "on_subscription" } };
    const settings = () => api.subscriptions.update.mock.calls.filter(([, params]) => params.payment_settings);
    const paid = { ...invoice("in_renewal", "paid", renewal, next), amount_paid: 2000 };
    api.subscriptions.update.mockClear();
    api.subscriptions.update.mockRejectedValueOnce(new Error("Stripe temporarily unavailable"));
    expect(await processRenewalEvent(subscriptionEvent("evt_card_fails", "invoice.paid", paid))).toBe(userId);
    await processRenewalEvent(subscriptionEvent("evt_card_again", "invoice.paid", paid));
    expect(settings()).toEqual([["sub_demo", setting], ["sub_demo", setting]]);
    const before = subscription;
    subscription = { ...subscription, ...setting };
    await processRenewalEvent(subscriptionEvent("evt_card_set", "invoice.paid", paid));
    expect(settings()).toHaveLength(2);
    subscription = before;
  });
  it("publishes a checkout draft only once when two requests resume it", async () => {
    const { publishOnce } = await import("@/lib/post-limits");
    const { saveRequest } = await import("@/lib/requests");
    const { fromDayNumber, todayInBerlin } = await import("@/lib/dates");
    const owner = "itest_paid_publication_attempt";
    await createUser(sql, owner);
    await sql`insert into publishing_memberships (user_id, starts_at, ends_at, source, amount_cents, currency)
      values (${owner}, now() - interval '1 day', now() + interval '1 month', 'payment', 500, 'eur')`;
    const today = todayInBerlin();
    const key = "55555555-0000-4000-8000-000000000001";
    const submit = () => publishOnce("search", owner, key, tx => saveRequest({
      checkIn: fromDayNumber(today + 4), checkOut: fromDayNumber(today + 10),
      city: "Berlin", country: "DE", cityLat: 52.52, cityLng: 13.405, guests: 1,
      datesFlexible: false, note: null, areas: [], roomType: "either",
      withChildren: false, withPets: false, needsAnmeldung: false, flintaOnly: false,
      maxBudgetCents: null, budgetPeriod: "night", swapListingId: null,
    }, owner, tx));
    const results = await Promise.all([submit(), submit()]);
    expect(results[0].id).toBe(results[1].id);
    expect(results.filter(result => result.created)).toHaveLength(1);
    expect(await sql`select id from housing_requests where seeker_id = ${owner}`).toHaveLength(1);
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

  it("accepts identifying payment details without an exact reference or email", async () => {
    const { POST } = await import("@/app/api/membership/declarations/route");
    const contractDetails = "Fixture payment, 14 December, €25";
    const submit = (locale: string) => POST(new Request("http://localhost/api/membership/declarations", {
      method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ kind: "extraordinary", name: "Synthetic Member", contractDetails, reason: "Synthetic reason", locale }),
    }));
    try {
      expect((await submit("en")).status).toBe(200);
      const [first] = await sql`select id, submitted_at from membership_declarations where contract_ref = ${contractDetails}`;
      const second = await submit("de");
      expect(second.status).toBe(200);
      expect(await second.json()).toMatchObject({ emailConfirmed: false, receipt: expect.stringContaining(first.id) });
      expect(await sql`select id, submitted_at from membership_declarations where contract_ref = ${contractDetails}`).toEqual([first]);
    } finally {
      await sql`delete from membership_declarations where contract_ref = ${contractDetails}`;
    }
  });

  it("uses an authorised inbox, retries a definite throttling response and holds ambiguous outcomes for review", async () => {
    const { sendBillingEmail } = await import("@/lib/billing-email");
    vi.stubEnv("ZEPTOMAIL_SEND_TOKEN", "test-token");
    vi.stubEnv("MEMBERSHIP_EMAIL_FROM", "hello@simbacasa.com");
    vi.stubEnv("MEMBERSHIP_TEST_EMAILS", " authorised@example.invalid ");
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(new Response(null, { status: 429 }))
      .mockResolvedValueOnce(Response.json({ request_id: "test-mail-id" }))
      .mockRejectedValueOnce(new Error("Network timeout"));
    vi.stubGlobal("fetch", fetchMock);
    const recipient = "authorised@example.invalid";
    const retryKey = "itest-transactional-retry";
    const unknownKey = "itest-transactional-timeout";
    const send = (key: string, to = recipient) => sendBillingEmail(key, to, "Receipt", "Synthetic receipt");
    try {
      expect(await send(retryKey, "unapproved@example.invalid")).toBe(false);
      expect(fetchMock).not.toHaveBeenCalled();
      expect(await send(retryKey)).toBe(false);
      expect(await send(retryKey)).toBe(false);
      expect(fetchMock).toHaveBeenCalledTimes(1);
      await sql`update billing_email_dispatches set retry_at = now() - interval '1 minute' where key = ${retryKey}`;
      expect(await send(retryKey)).toBe(true);
      expect(await send(retryKey)).toBe(true);
      const request = fetchMock.mock.calls[1][1];
      expect(JSON.parse(request.body)).toMatchObject({
        to: [{ email_address: { address: recipient } }], client_reference: retryKey, track_clicks: false, track_opens: false,
      });
      expect(await send(unknownKey)).toBe(false);
      expect(await send(unknownKey)).toBe(false);
      expect(fetchMock).toHaveBeenCalledTimes(3);
      expect(await sql`select state from billing_email_dispatches where key = ${unknownKey}`).toEqual([{ state: "review" }]);
    } finally {
      vi.unstubAllGlobals();
      vi.stubEnv("ZEPTOMAIL_SEND_TOKEN", "");
      vi.stubEnv("MEMBERSHIP_TEST_EMAILS", "");
      await sql`delete from billing_email_dispatches where key in (${retryKey}, ${unknownKey})`;
    }
  });

  it("applies the same launch and withdrawal protection to offers and searches", async () => {
    const { publicationEntitlement, recordPublication } = await import("@/lib/publication-entitlement");
    const { reconfirmAvailability } = await import("@/lib/listing-reconfirmation");
    const { withdrawPublishedPosts } = await import("@/lib/membership-withdrawal");
    const owner = "itest_v04_publication";
    await createUser(sql, owner);
    const launchOffer = await createListing(sql, owner, "published");
    const paidSearch = await createRequest(sql, owner, "open");
    const priorSearch = await createRequest(sql, owner, "open");
    const now = new Date();
    const [payment] = await sql<{ id: number }[]>`insert into publishing_memberships
      (user_id, starts_at, ends_at, source, external_ref, amount_cents, currency) values
      (${owner}, now() - interval '1 day', now() + interval '30 days', 'payment', 'renewal:sub_withdraw:in_test', 2500, 'eur')
      returning id`;
    const [prior] = await sql<{ id: number }[]>`insert into publishing_memberships
      (user_id, starts_at, ends_at, source, external_ref, amount_cents, currency) values
      (${owner}, now() - interval '60 days', now() - interval '30 days', 'payment', 'renewal:sub_old:in_old', 5000, 'eur')
      returning id`;
    const input = { userId: owner, publishedAt: now };
    await recordPublication(getDb(), { ...input, kind: "offer", postId: launchOffer, source: "launch", paymentId: null, subscriptionId: null });
    await recordPublication(getDb(), { ...input, kind: "search", postId: paidSearch, ...await publicationEntitlement(getDb(), owner, now) });
    await recordPublication(getDb(), { ...input, kind: "search", postId: priorSearch, source: "paid", paymentId: prior.id, subscriptionId: "sub_old" });
    expect(await reconfirmAvailability("offer", launchOffer, owner, now)).toBe(true);
    expect(await reconfirmAvailability("search", paidSearch, owner, now)).toBe(true);
    expect(await withdrawPublishedPosts(getDb(), owner, payment.id, "sub_withdraw", now)).toEqual({
      offerIds: [], searchIds: [paidSearch],
    });
    expect(await sql`select status from listings where id = ${launchOffer}`).toEqual([{ status: "published" }]);
    expect(await sql`select status from housing_requests where id = ${priorSearch}`).toEqual([{ status: "open" }]);
  });

  it("refunds from the actual test invoice and makes retry safe", async () => {
    const { refundAnnualInvoice } = await import("@/lib/membership-refunds");
    api.invoices.retrieve.mockResolvedValue({ id: "in_test_refund", livemode: false, status: "paid", currency: "eur", amount_paid: 5000 });
    api.invoicePayments.list.mockResolvedValue({ data: [{ payment: { payment_intent: "pi_test" } }] });
    api.refunds.list.mockReturnValue([{ amount: 1250, metadata: { simbacasa_refund: "previous" }, status: "succeeded" }]);
    api.refunds.create.mockResolvedValue({ id: "re_rest", amount: 3750, status: "succeeded" });
    await refundAnnualInvoice("in_test_refund", 5000, "withdrawal-refund:in_test_refund", true);
    expect(api.refunds.create).toHaveBeenLastCalledWith({
      payment_intent: "pi_test", amount: 3750, metadata: { simbacasa_refund: "withdrawal-refund:in_test_refund" },
    }, { idempotencyKey: "withdrawal-refund:in_test_refund" });
    expect(api.creditNotes.create).toHaveBeenLastCalledWith({
      invoice: "in_test_refund", amount: 3750, reason: "order_change", email_type: "none",
      refunds: [{ refund: "re_rest", amount_refunded: 3750 }],
      metadata: { simbacasa_refund: "re_rest" },
    }, { idempotencyKey: "membership-credit-note:re_rest" });
  });

  it("credits full and partial refunds against their historical invoice line and taxes", async () => {
    const { documentInvoiceRefund } = await import("@/lib/membership-refunds");
    api.invoices.retrieve.mockResolvedValue({
      livemode: false, status: "paid", total: 2500, total_excluding_tax: 2101,
      total_taxes: [{ amount: 399 }], automatic_tax: { enabled: true },
      lines: { data: [{ id: "il_taxed", quantity: 1 }], has_more: false },
    });
    api.creditNotes.preview.mockResolvedValueOnce({ total: 2500, total_taxes: [{ amount: 399 }] })
      .mockResolvedValueOnce({ total: 1250, total_taxes: [{ amount: 200 }] });
    await documentInvoiceRefund("in_original", { id: "re_full", amount: 2500, status: "succeeded" });
    expect(api.creditNotes.create).toHaveBeenLastCalledWith(expect.objectContaining({
      lines: [{ type: "invoice_line_item", invoice_line_item: "il_taxed", quantity: 1 }],
    }), { idempotencyKey: "membership-credit-note:re_full" });
    await documentInvoiceRefund("in_original", { id: "re_part", amount: 1250, status: "succeeded" });
    expect(api.creditNotes.create).toHaveBeenLastCalledWith(expect.objectContaining({
      lines: [{ type: "invoice_line_item", invoice_line_item: "il_taxed", amount: 1250 }],
    }), { idempotencyKey: "membership-credit-note:re_part" });
    api.creditNotes.list.mockReturnValueOnce([{ status: "issued", metadata: { simbacasa_refund: "re_part" } }]);
    const calls = api.creditNotes.create.mock.calls.length;
    await documentInvoiceRefund("in_original", { id: "re_part", amount: 1250, status: "succeeded" });
    expect(api.creditNotes.create).toHaveBeenCalledTimes(calls);
    // Our own email waits for the refund to succeed, so a pending one keeps Stripe's.
    api.creditNotes.preview.mockResolvedValueOnce({ total: 1250, total_taxes: [{ amount: 200 }] });
    await documentInvoiceRefund("in_original", { id: "re_slow", amount: 1250, status: "pending" });
    expect(api.creditNotes.create).toHaveBeenLastCalledWith(expect.objectContaining({ email_type: "credit_note" }), expect.anything());
  });

  it("moves no money when Stripe can't document a taxed refund", async () => {
    const { refundAnnualInvoice } = await import("@/lib/membership-refunds");
    api.invoices.retrieve.mockResolvedValue({
      id: "in_taxed", livemode: false, status: "paid", currency: "eur", amount_paid: 2000, total: 2000, total_excluding_tax: 1681,
      total_taxes: [{ amount: 319 }], automatic_tax: { enabled: true },
      lines: { data: [{ id: "il_taxed", quantity: 1 }], has_more: false },
    });
    api.invoicePayments.list.mockResolvedValue({ data: [{ payment: { payment_intent: "pi_taxed" } }] });
    api.refunds.list.mockReturnValue([]);
    api.refunds.create.mockClear();
    api.creditNotes.preview.mockRejectedValueOnce(new Error("The sum of refunds must equal the credit note"));
    await expect(refundAnnualInvoice("in_taxed", 1984, "cancellation-refund:in_taxed")).rejects.toThrow();
    expect(api.refunds.create).not.toHaveBeenCalled();

    api.creditNotes.preview.mockResolvedValue({ total: 1984, total_taxes: [{ amount: 317 }] });
    api.refunds.create.mockResolvedValue({ id: "re_taxed", amount: 1984, status: "succeeded" });
    await refundAnnualInvoice("in_taxed", 1984, "cancellation-refund:in_taxed");
    expect(api.creditNotes.preview).toHaveBeenLastCalledWith(expect.objectContaining({
      lines: [{ type: "invoice_line_item", invoice_line_item: "il_taxed", amount: 1984 }],
      refunds: [{ refund: "re_taxed", amount_refunded: 1984 }],
    }));

    // A retry after an interrupted attempt documents the refund that already went out.
    api.refunds.create.mockClear();
    api.refunds.list.mockReturnValue([{ id: "re_taxed", amount: 1984, status: "succeeded", metadata: { simbacasa_refund: "cancellation-refund:in_taxed" } }]);
    await refundAnnualInvoice("in_taxed", 1984, "cancellation-refund:in_taxed");
    expect(api.refunds.create).not.toHaveBeenCalled();
    api.creditNotes.preview.mockReset();
  });

  it("waits thirty days, then voids the outstanding renewal before ending billing", async () => {
    await sql`update membership_billing set failed_invoice_id = 'in_unpaid_final',
      failed_period_at = '2029-01-01T10:00:00Z', status = 'past_due' where user_id = ${userId}`;
    api.invoices.retrieve.mockResolvedValue({ id: "in_unpaid_final", livemode: false, status: "open" });
    api.invoices.voidInvoice.mockResolvedValue({ id: "in_unpaid_final", status: "void" });
    api.subscriptions.cancel.mockResolvedValue({ id: "sub_demo", status: "canceled" });
    expect(await closeUnpaidRenewals(date("2029-01-30T10:00:00Z"))).toBe(0);
    expect(await closeUnpaidRenewals(date("2029-01-31T10:00:00Z"))).toBe(1);
    expect(api.invoices.voidInvoice).toHaveBeenCalledWith("in_unpaid_final", {}, { idempotencyKey: "waive-renewal:in_unpaid_final" });
    expect(api.subscriptions.cancel).toHaveBeenCalledWith("sub_demo", { invoice_now: false, prorate: false });
    expect((await billingFor(userId))?.failedInvoiceId).toBeNull();
    expect(await closeUnpaidRenewals(date("2029-02-01T10:00:00Z"))).toBe(0);
  });

  it("allows reconfirmations and free corrections for both kinds without paid access", async () => {
    const { publishWithinLimit } = await import("@/lib/post-limits");
    const { reconfirmAvailability } = await import("@/lib/listing-reconfirmation");
    const owner = "itest_v04_no_membership";
    await createUser(sql, owner);
    const offer = await createListing(sql, owner, "published");
    const search = await createRequest(sql, owner, "open");
    vi.stubEnv("CHARGING_STARTS", "2026-01-01");
    for (const [kind, postId] of [["offer", offer], ["search", search]] as const) {
      expect(await reconfirmAvailability(kind, postId, owner)).toBe(true);
      expect(await publishWithinLimit(kind, owner, {
        postId, isAlreadyActive: async () => true, isFreeCorrection: async () => true,
      }, async () => postId)).toBe(postId);
      await expect(publishWithinLimit(kind, owner, {
        postId, isAlreadyActive: async () => true, isFreeCorrection: async () => false,
      }, async () => postId)).rejects.toThrow("paid membership");
      await expect(publishWithinLimit(kind, owner, {
        postId, isAlreadyActive: async () => false, isFreeCorrection: async () => true,
      }, async () => postId)).rejects.toThrow("paid membership");
      await sql`UPDATE ${sql(kind === "offer" ? "listings" : "housing_requests")} SET launch_entitled = true WHERE id = ${postId}`;
      const edit = (keeps: boolean) => publishWithinLimit(kind, owner, {
        postId, isAlreadyActive: async () => true, isFreeCorrection: async () => false, keepsLaunchPost: async () => keeps,
      }, async () => postId);
      expect(await edit(true)).toBe(postId);
      await expect(edit(false)).rejects.toThrow("paid membership");
    }
  });

  it("keeps live German posts discoverable without payment while enforcing approval and verification gates", async () => {
    const { requireVerifiedContact } = await import("@/lib/session");
    const { revealContact } = await import("@/lib/contact");
    const { runSearch } = await import("@/lib/search");
    const { listingPostText } = await import("@/lib/bot");
    const { todayInBerlin } = await import("@/lib/dates");
    const owner = "itest_v04_discovery_owner";
    const viewer = "itest_v04_discovery_viewer";
    await createUser(sql, owner);
    await createUser(sql, viewer);
    const offer = await createListing(sql, owner, "published", "Zimmer am Hinterhof");
    await sql`update listings set max_guests = 2 where id = ${offer}`;
    const search = await createRequest(sql, owner, "open");
    await sql`insert into publishing_memberships (user_id, starts_at, ends_at, source)
      values (${owner}, now() - interval '60 days', now() - interval '1 day', 'payment')`;
    const today = todayInBerlin();
    const searchHomes = () => runSearch({
      checkIn: today + 12, checkOut: today + 17, guests: 1, maxPricePerNightCents: null,
      roomType: null, flintaOnly: false, anmeldung: false, pets: false, bbox: null, near: null,
    });
    expect(await hasActiveMembership(getDb(), owner, new Date())).toBe(false);
    expect(await hasActiveMembership(getDb(), viewer, new Date())).toBe(false);
    expect(() => requireVerifiedContact({ idCheckStatus: "submitted" })).toThrow();
    expect(() => requireVerifiedContact({ idCheckStatus: "verified" })).not.toThrow();
    expect((await searchHomes()).exact).toEqual(expect.arrayContaining([expect.objectContaining({ id: offer })]));
    expect(await listingPostText(offer, getDb())).toContain("Zimmer am Hinterhof");
    const telegram = await import("@/lib/telegram-api");
    await sql`update users set telegram_id = 990015, telegram_handle = '@discovery_owner' where id = ${owner}`;
    const configured = vi.spyOn(telegram, "isBotConfigured").mockReturnValue(true);
    const lookup = vi.spyOn(telegram, "botCall").mockResolvedValue({
      id: 990015, type: "private", username: "discovery_owner",
    });
    try {
      expect(await revealContact(offer, viewer)).toMatchObject({ ok: true });
      expect(await revealContact(search, viewer, "search")).toMatchObject({ ok: true });
    } finally {
      lookup.mockRestore();
      configured.mockRestore();
    }

    await sql`update users set is_banned = true where id = ${owner}`;
    const hidden = await searchHomes();
    expect([...hidden.exact, ...hidden.nearMisses, ...(hidden.unconfirmed ?? [])].some(({ id }) => id === offer)).toBe(false);
    expect(await listingPostText(offer, getDb())).toBeNull();
    expect(await revealContact(offer, viewer)).toMatchObject({ ok: false, reason: "not_found" });
    expect(await revealContact(search, viewer, "search")).toMatchObject({ ok: false, reason: "not_found" });
  });

  it.each([
    { from: "month", to: "year", before: 500, after: 4800, end: seconds("2028-02-01T10:00:00Z") },
    { from: "year", to: "month", before: 4800, after: 500, end: next },
  ])("applies a paid provider transition from $from to $to once", async ({ from, to, before, after, end }) => {
    const owner = `itest_phase_${to}`;
    const subId = `sub_phase_${to}`;
    const checkoutId = `cs_test_phase_${to}`;
    const invoiceId = `in_phase_${to}`;
    const priceId = `price_phase_${to}`;
    const customer = `cus_phase_${to}`;
    await createUser(sql, owner);
    await sql`INSERT INTO membership_billing (user_id,customer_id,subscription_id,checkout_id,status,email,locale,consent_version,consent_at,contribution_cents,billing_interval)
      VALUES (${owner},${customer},${subId},${checkoutId},'active','phase@simba.test','en',${MEMBERSHIP_TERMS_VERSION},now(),${before},${from})`;
    await sql`INSERT INTO membership_billing_events (key,user_id,kind,details)
      VALUES (${checkoutId},${owner},'renewal-consent',jsonb_build_object('attempt','phase-attempt'))`;
    await sql`INSERT INTO membership_scheduled_changes (user_id,subscription_id,schedule_id,price_id,billing_interval,contribution_cents,effective_at)
      VALUES (${owner},${subId},${"schedule_" + to},${priceId},${to},${after},${new Date(renewal * 1000).toISOString()}::timestamptz)`;
    const providerSubscription = {
      ...subscription, id: subId, customer, status: "active", cancel_at: null,
      metadata: { userId: owner, membershipAttempt: "phase-attempt" },
      items: { data: [{ id: "si_demo", current_period_start: renewal, current_period_end: end,
        price: { id: priceId, unit_amount: after, recurring: { interval: to } } }] },
    };
    const paid = { ...invoice(invoiceId, "paid", renewal, end, subId), amount_paid: after, livemode: false };
    const event = subscriptionEvent(`evt_phase_${to}`, "invoice.paid", paid);
    for (let delivery = 0; delivery < 2; delivery++) {
      api.subscriptions.retrieve.mockResolvedValueOnce(providerSubscription);
      if (delivery === 0) api.subscriptions.retrieve.mockResolvedValueOnce(providerSubscription);
      api.checkout.sessions.retrieve.mockResolvedValueOnce({ ...checkout, id: checkoutId, customer, client_reference_id: owner });
      if (delivery === 0) api.invoices.retrieve.mockResolvedValueOnce(paid);
      await processRenewalEvent(event);
    }
    expect(await billingFor(owner)).toMatchObject({
      billingInterval: to, contributionCents: after, renewalAt: new Date(end * 1000),
    });
    expect(await sql`SELECT 1 FROM membership_scheduled_changes WHERE user_id=${owner}`).toHaveLength(0);
    expect(await sql`SELECT amount_cents FROM publishing_memberships WHERE user_id=${owner}`).toEqual([{ amount_cents: after }]);
  });

  it.each([
    [2000, "happy", "en"], [3000, "mighty", "en"], [3000, "custom", "de"],
    [5000, "custom", "en"], [7500, "custom", "en"], [10000, "custom", "de"], [3700, "custom", "de"],
  ] as const)("reconciles an annual checkout for %s cents (%s, %s)", async (cents, option, locale) => {
    const suffix = `${option}_${cents}`;
    const owner = `itest_annual_checkout_${suffix}`;
    const sessionId = `cs_test_annual_${suffix}`;
    const subscriptionId = `sub_annual_${suffix}`;
    const customer = `cus_annual_${suffix}`;
    const paid = { ...invoice(`in_annual_${suffix}`, "paid", start, renewal, subscriptionId), customer, amount_paid: cents, total: cents };
    await createUser(sql, owner);
    api.checkout.sessions.create.mockResolvedValueOnce({ ...checkout, id: sessionId });
    await expect(startRenewalCheckout(owner, cents, locale, MEMBERSHIP_TERMS_VERSION, "year", undefined, option)).resolves.toBe(checkout.url);
    expect(api.prices.create).toHaveBeenLastCalledWith(
      expect.objectContaining({ unit_amount: cents, tax_behavior: "inclusive", recurring: { interval: "year" } }),
      expect.any(Object),
    );
    const request = api.checkout.sessions.create.mock.lastCall![0];
    expect(request).toMatchObject({
      mode: "subscription", line_items: [{ price: `price_${cents}`, quantity: 1 }],
      metadata: { membershipContributionOption: option },
      branding_settings: { display_name: "SimbaCasa" },
    });
    expect(request.custom_text.submit.message.replace(/\s/g, " ")).toContain(locale === "de"
      ? `${cents / 100} € heute, danach ${cents / 100} € pro Jahr bis zur Kündigung.`
      : `€${cents / 100} today, then €${cents / 100} every year until you cancel.`);
    expect(request.consent_collection).toEqual({ terms_of_service: "required" });
    expect(request.cancel_url).toContain(`amount=${cents / 100}&interval=year&option=${option}`);
    expect(await billingFor(owner)).toMatchObject({ billingInterval: "year", contributionCents: cents, status: "pending" });

    const current = {
      ...subscription, id: subscriptionId, customer, metadata: request.metadata, status: "active", cancel_at: null,
      items: { data: [{ ...subscription.items.data[0], id: "si_demo", current_period_start: start, current_period_end: renewal,
        price: { id: `price_${cents}`, unit_amount: cents, recurring: { interval: "year" } } }] },
    };
    api.checkout.sessions.retrieve.mockResolvedValueOnce({ ...checkout, id: sessionId, customer, customer_email: "receipt@example.test" });
    api.subscriptions.retrieve.mockResolvedValueOnce(current).mockResolvedValueOnce(current).mockResolvedValueOnce(current);
    api.invoices.retrieve.mockResolvedValueOnce(paid);
    const event = subscriptionEvent(`evt_annual_${suffix}`, "invoice.paid", paid);
    await processRenewalEvent(event);
    await processRenewalEvent(event);
    expect(await billingFor(owner)).toMatchObject({ billingInterval: "year", contributionCents: cents, status: "active", renewalAt: new Date(renewal * 1000) });
    expect(await sql`select amount_cents from publishing_memberships where user_id = ${owner}`).toEqual([{ amount_cents: cents }]);
    expect(await sql`select details from membership_billing_events where key = ${`annual-payment:${paid.id}`}`).toEqual([
      { details: { amountCents: cents, checkoutId: sessionId, option } },
    ]);
    const [{ payload }] = await sql`select payload from membership_billing_mail where user_id = ${owner} and kind = 'contract'`;
    expect(payload.design.summary[0].value.replace(/\s/g, " ")).toBe(locale === "de" ? `${cents / 100} €` : `€${cents / 100}`);
    if (cents === 7500) {
      const { renderMembershipContract } = await import("@/lib/membership-contract-pdf");
      const pdf = await renderMembershipContract(payload, "http://localhost:4000");
      expect(pdf.subarray(0, 5).toString()).toBe("%PDF-");
    }
  });

  it("sends ordinary connection confirmations without asking for a contribution", async () => {
    const { fakeTelegram } = await import("@/test/telegram-mock");
    const { onStayRecorded } = await import("@/lib/bot");
    const host = "itest_v04_stay_host";
    const guest = "itest_v04_stay_guest";
    await createUser(sql, host, { telegramId: 910011 });
    await createUser(sql, guest, { telegramId: 910010 });
    const [stay] = await sql<{ id: number }[]>`insert into stays (listing_title, host_id, guest_id, arrangement_id)
      values ('Test stay', ${host}, ${guest}, gen_random_uuid()) returning id`;
    vi.stubEnv("TELEGRAM_BOT_TOKEN", "test-bot");
    vi.stubEnv("TELEGRAM_CONNECTION_STICKER_ID", "test-connection");
    const bot = fakeTelegram();
    try {
      await onStayRecorded(stay.id);
      expect(bot.sends()).toHaveLength(2);
      expect(bot.sends().map(call => call.params.text)).toEqual(expect.arrayContaining([
        expect.stringContaining("A home found."), expect.stringContaining("A home shared."),
      ]));
      await sql`insert into publishing_memberships (user_id, starts_at, ends_at, source)
        values (${guest}, now() - interval '1 day', now() + interval '30 days', 'payment')`;
      await onStayRecorded(stay.id);
      expect(bot.sends()).toHaveLength(2);
      expect(bot.sends().at(-1)?.params.text).not.toContain("Choose your contribution");
      const stickers = bot.calls.filter(call => call.method === "sendSticker");
      expect(stickers.map(call => call.params)).toEqual(expect.arrayContaining([
        { chat_id: 910010, sticker: "test-connection" }, { chat_id: 910011, sticker: "test-connection" },
      ]));
      expect(stickers).toHaveLength(2);
      for (const sticker of stickers) {
        expect(bot.calls.findIndex(call => call.method === "sendMessage" && call.params.chat_id === sticker.params.chat_id))
          .toBeLessThan(bot.calls.indexOf(sticker));
      }
    } finally {
      vi.unstubAllGlobals();
    }
  });

});
