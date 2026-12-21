import { expect, it } from "vitest";
import { billingEmailAllowed } from "../membership-contract";

const member = "member@example.com";

it("requires an explicit allowlist and opt-in for hosted staging billing email", () => {
  const staging = { VERCEL_ENV: "preview", STAGING_TRANSACTIONAL_EMAIL_RECIPIENTS: " tester@example.com " };
  expect(billingEmailAllowed(member, staging)).toBe(false);
  expect(billingEmailAllowed("tester@example.com", staging)).toBe(false);
  const enabled = { ...staging, STAGING_EMAIL_DELIVERY: "on" };
  expect(billingEmailAllowed(member, enabled)).toBe(false);
  expect(billingEmailAllowed("Tester@example.com", enabled)).toBe(true);
});

it("skips reserved .invalid addresses when sending to everyone", () => {
  expect(billingEmailAllowed("tg_123@users.telegram.invalid", { VERCEL_ENV: "preview" })).toBe(false);
  expect(billingEmailAllowed("anna@example.invalid", { VERCEL_ENV: "preview" })).toBe(false);
});

it("keeps local development and production to the test inboxes", () => {
  const local = { MEMBERSHIP_TEST_EMAILS: "tester@example.com" };
  expect(billingEmailAllowed(member, local)).toBe(false);
  expect(billingEmailAllowed("Tester@example.com", local)).toBe(true);
  const production = { VERCEL_ENV: "production", MEMBERSHIP_TEST_EMAILS: "tester@example.com" };
  expect(billingEmailAllowed(member, production)).toBe(false);
  expect(billingEmailAllowed("tester@example.com", production)).toBe(true);
});
