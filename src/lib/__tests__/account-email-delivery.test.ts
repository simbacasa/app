import { afterEach, expect, it, vi } from "vitest";
import { accountEmailDeliveryAvailable } from "../billing-email";

const stranger = "someone@example.com";
const tester = "tester@example.com";

function env(values: Record<string, string>) {
  vi.stubEnv("ZEPTOMAIL_SEND_TOKEN", "token");
  vi.stubEnv("RESEND_API_KEY", "");
  vi.stubEnv("MEMBERSHIP_TEST_EMAILS", tester);
  vi.stubEnv("ACCOUNT_EMAIL_DELIVERY_ENABLED", "");
  for (const [key, value] of Object.entries(values)) vi.stubEnv(key, value);
}

afterEach(() => vi.unstubAllEnvs());

it("requires a staging provider and explicit recipient approval", () => {
  env({ NODE_ENV: "production", VERCEL_ENV: "preview", STAGING_TRANSACTIONAL_EMAIL_RECIPIENTS: tester });
  expect(accountEmailDeliveryAvailable(tester)).toBe(false);
  vi.stubEnv("STAGING_EMAIL_DELIVERY", "on");
  expect(accountEmailDeliveryAvailable(tester)).toBe(false);
  vi.stubEnv("STAGING_MEMBERSHIP_EMAIL_FROM", "staging@example.com");
  vi.stubEnv("STAGING_ZEPTOMAIL_SEND_TOKEN", "token");
  expect(accountEmailDeliveryAvailable(tester)).toBe(false);
  vi.stubEnv("STAGING_ZEPTOMAIL_SEND_TOKEN", "isolated-token");
  expect(accountEmailDeliveryAvailable(tester)).toBe(true);
  expect(accountEmailDeliveryAvailable(stranger)).toBe(false);
});

it("keeps local staging setups to test inboxes", () => {
  env({ NODE_ENV: "development", VERCEL_ENV: "", STAGING_TRANSACTIONAL_EMAIL_RECIPIENTS: "hello@simbacasa.com" });
  expect(accountEmailDeliveryAvailable(stranger)).toBe(false);
  expect(accountEmailDeliveryAvailable("hello@simbacasa.com")).toBe(true);
});

it("only sends to test inboxes in local development", () => {
  env({ NODE_ENV: "development", VERCEL_ENV: "" });
  expect(accountEmailDeliveryAvailable(stranger)).toBe(false);
  expect(accountEmailDeliveryAvailable(tester)).toBe(true);
});

it("needs the on-switch in production", () => {
  env({ NODE_ENV: "production", VERCEL_ENV: "production" });
  expect(accountEmailDeliveryAvailable(stranger)).toBe(false);
  vi.stubEnv("ACCOUNT_EMAIL_DELIVERY_ENABLED", "1");
  expect(accountEmailDeliveryAvailable(stranger)).toBe(true);
});

it("sends nothing without an email provider", () => {
  env({ NODE_ENV: "production", VERCEL_ENV: "preview", ZEPTOMAIL_SEND_TOKEN: "" });
  expect(accountEmailDeliveryAvailable(stranger)).toBe(false);
});

it("never sends account emails to reserved .invalid addresses", () => {
  env({ VERCEL_ENV: "preview", STAGING_EMAIL_DELIVERY: "on", STAGING_MEMBERSHIP_EMAIL_FROM: "staging@example.com", STAGING_ZEPTOMAIL_SEND_TOKEN: "isolated-token", STAGING_TRANSACTIONAL_EMAIL_RECIPIENTS: `${stranger},tg_123@users.telegram.invalid` });
  expect(accountEmailDeliveryAvailable("tg_123@users.telegram.invalid")).toBe(false);
  expect(accountEmailDeliveryAvailable(stranger)).toBe(true);
});
