import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { billingEmailAllowed, membershipPaymentsEnabled, paymentsMode, stripeSetting } from "../membership-contract";
import { joiningCheckoutEnabled } from "../community-joining";
import { hasInvoiceReference, isStripeConfigured, stripe, verifyWebhook } from "../stripe-membership";

beforeEach(() => {
  // Production holds both sets. MEMBERSHIP_PAYMENTS alone picks one.
  for (const [prefix, mode] of [["STRIPE_", "test"], ["STRIPE_LIVE_", "live"]]) {
    vi.stubEnv(`${prefix}SECRET_KEY`, `sk_${mode}_fixture`);
    vi.stubEnv(`${prefix}WEBHOOK_SECRET`, `whsec_${mode}`);
    vi.stubEnv(`${prefix}MEMBERSHIP_PRODUCT`, `prod_${mode}`);
    vi.stubEnv(`${prefix}COMMUNITY_JOINING_PRICE`, `price_${mode}`);
  }
  vi.stubEnv("APP_ENV", undefined);
});
afterEach(() => vi.unstubAllEnvs());

async function accepts(secret: string, livemode: boolean) {
  const body = JSON.stringify({ id: "evt_fixture", livemode });
  const signature = stripe().webhooks.generateTestHeaderString({ payload: body, secret });
  return await verifyWebhook(body, signature) !== null;
}

it("switches production between test and real payments with one setting", async () => {
  vi.stubEnv("VERCEL_ENV", "production");
  for (const [setting, mode, other] of [["sandbox", "test", "live"], ["live", "live", "test"]] as const) {
    vi.stubEnv("MEMBERSHIP_PAYMENTS", setting);
    expect(paymentsMode()).toBe(setting);
    expect(stripeSetting("MEMBERSHIP_PRODUCT")).toBe(`prod_${mode}`);
    expect(membershipPaymentsEnabled()).toBe(true);
    expect(joiningCheckoutEnabled()).toBe(true);
    expect(billingEmailAllowed("member@example.test")).toBe(true);
    expect(await accepts(`whsec_${mode}`, mode === "live")).toBe(true);
    expect(await accepts(`whsec_${mode}`, mode !== "live")).toBe(false);
    expect(await accepts(`whsec_${other}`, mode === "live")).toBe(false);
  }
  vi.stubEnv("MEMBERSHIP_PAYMENTS", "off");
  expect(isStripeConfigured()).toBe(false);
  expect(joiningCheckoutEnabled()).toBe(false);
  expect(() => stripe()).toThrow();
});

it("never takes real money outside production, or with a key in the wrong slot", () => {
  for (const environment of ["preview", undefined]) {
    vi.stubEnv("VERCEL_ENV", environment);
    vi.stubEnv("MEMBERSHIP_PAYMENTS", "live");
    expect(isStripeConfigured()).toBe(false);
    vi.stubEnv("MEMBERSHIP_PAYMENTS", "sandbox");
    expect(isStripeConfigured()).toBe(true);
  }
  vi.stubEnv("STRIPE_SECRET_KEY", "sk_live_fixture");
  expect(isStripeConfigured()).toBe(false);
});

it("recognises invoices from both modes", () => {
  for (const reference of ["cs_test_a1", "cs_live_a1", "renewal:sub_1:in_1"]) expect(hasInvoiceReference(reference)).toBe(true);
  expect(hasInvoiceReference("cs_other_a1")).toBe(false);
});
