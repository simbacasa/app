import { afterEach, expect, it, vi } from "vitest";
import { isStripeConfigured, stripe, verifyWebhook } from "../stripe-membership";

afterEach(() => vi.unstubAllEnvs());

it("rejects live keys and live events on staging", async () => {
  vi.stubEnv("VERCEL_ENV", "preview");
  vi.stubEnv("MEMBERSHIP_PAYMENTS", "sandbox");
  vi.stubEnv("STRIPE_SECRET_KEY", "sk_live_fixture");
  expect(isStripeConfigured()).toBe(false);
  expect(() => stripe()).toThrow();
  vi.stubEnv("STRIPE_SECRET_KEY", "sk_test_fixture");
  vi.stubEnv("MEMBERSHIP_PAYMENTS", "");
  expect(isStripeConfigured()).toBe(false);
  vi.stubEnv("MEMBERSHIP_PAYMENTS", "sandbox");
  vi.stubEnv("STRIPE_WEBHOOK_SECRET", "whsec_fixture");
  expect(isStripeConfigured()).toBe(true);
  for (const livemode of [true, false]) {
    const body = JSON.stringify({ id: "evt_fixture", livemode });
    const signature = stripe().webhooks.generateTestHeaderString({ payload: body, secret: "whsec_fixture" });
    if (livemode) expect(await verifyWebhook(body, signature)).toBeNull();
    else expect(await verifyWebhook(body, signature)).toMatchObject({ livemode: false });
  }
});
