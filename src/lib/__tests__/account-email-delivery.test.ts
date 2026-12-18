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

it("limits hosted staging to the approved test inbox", () => {
  env({ NODE_ENV: "production", VERCEL_ENV: "preview" });
  expect(accountEmailDeliveryAvailable(stranger)).toBe(false);
  expect(accountEmailDeliveryAvailable("hello@simbacasa.com")).toBe(false);
  vi.stubEnv("STAGING_TRANSACTIONAL_EMAIL_RECIPIENTS", "hello@simbacasa.com");
  expect(accountEmailDeliveryAvailable("hello@simbacasa.com")).toBe(true);
  env({ NODE_ENV: "production", VERCEL_ENV: "", APP_ENV: "staging" });
  expect(accountEmailDeliveryAvailable(stranger)).toBe(false);
  expect(accountEmailDeliveryAvailable("hello@simbacasa.com")).toBe(true);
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
