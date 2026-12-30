import { expect, it } from "vitest";
import { awaitingFirstPayment, personalMembership, personalMembershipLabel } from "../personal-membership";
import { chargingHasStarted, chargingStartDay } from "../publishing-rights";

const now = new Date("2026-12-12T12:00:00Z");
const next = new Date("2027-01-01T12:00:00Z");
const start = new Date("2026-12-01T12:00:00Z");
const billing = {
  userId: "test", customerId: "cus_fixture", subscriptionId: "sub_fixture", checkoutId: null,
  status: "active", contributionCents: 500, billingInterval: "month" as const, locale: "en" as const,
  email: "fixture@test.invalid", consentVersion: "fixture", consentAt: start, startsAt: start,
  renewalAt: next, cancelAt: null, graceUntil: null, failedInvoiceId: null, failedPeriodAt: null, firstTermEndsAt: null,
};
const payment = {
  id: 1, userId: "test", source: "payment" as const, amountCents: 500, currency: "EUR", externalRef: null,
  startsAt: start, endsAt: next, createdAt: start,
};

it.each([[500, "SimbaCasa Membership · €5/month"], [1000, "SimbaCasa Membership · €10/month"], [1200, "SimbaCasa Membership · €12/month"]])(
  "shows the paid amount for this period before a scheduled contribution change", (amount, label) => {
    const row = { ...billing, contributionCents: 2500 };
    const state = personalMembership(row, [{ ...payment, amountCents: amount }], now);
    expect(personalMembershipLabel(state, row, true, "en")).toBe(label);
  },
);

it("distinguishes community access, remaining access, expiration, and failed payment", () => {
  expect(personalMembershipLabel(personalMembership(null, [], now), null, true, "en")).toBe("Community member");
  const cancelled = { ...billing, cancelAt: next };
  expect(personalMembershipLabel(personalMembership(cancelled, [payment], now), cancelled, true, "en")).toBe("Active until 1 January 2027");
  const expired = { ...cancelled, status: "canceled" };
  expect(personalMembershipLabel(personalMembership(expired, [payment], next), expired, true, "en")).toBe("Community member");
  const failed = { ...billing, status: "past_due" };
  expect(personalMembershipLabel(personalMembership(failed, [payment], now), failed, true, "en")).toBe("Payment due");
  const adminGrant = { ...payment, source: "admin" as const, amountCents: null };
  expect(personalMembershipLabel(personalMembership(null, [adminGrant], now), null, true, "en")).toBe("Publishing access until 1 January 2027");
});

it("uses the configured launch boundary", () => {
  const end = chargingStartDay({ CHARGING_STARTS: "2027-01-23" });
  expect(chargingHasStarted(now, end)).toBe(false);
  expect(chargingHasStarted(new Date("2027-01-23T12:00:00Z"), end)).toBe(true);
});

it("waits for the first payment after checkout and stops once it is recorded or the checkout failed", () => {
  const started = { ...billing, checkoutId: "cs_fixture", subscriptionId: null, status: "pending" };
  expect(awaitingFirstPayment(started, [], now)).toBe(true);
  const reported = { ...started, subscriptionId: "sub_fixture", status: "active" };
  expect(awaitingFirstPayment(reported, [], now)).toBe(true);
  const recorded = { ...payment, externalRef: "renewal:sub_fixture:in_fixture" };
  expect(awaitingFirstPayment(reported, [recorded], now)).toBe(false);
  expect(awaitingFirstPayment(reported, [recorded], next)).toBe(false);
  expect(awaitingFirstPayment({ ...reported, status: "incomplete_expired" }, [], now)).toBe(false);
  expect(awaitingFirstPayment(null, [], now)).toBe(false);
});
