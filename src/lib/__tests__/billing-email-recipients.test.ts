import { expect, it } from "vitest";
import { billingEmailAllowed } from "../membership-contract";

const member = "member@example.com";

it("sends billing emails to every member on hosted staging, like production will", () => {
  const staging = { VERCEL_ENV: "preview" };
  expect(billingEmailAllowed(member, staging)).toBe(true);
  expect(billingEmailAllowed("hello@simbacasa.com", staging)).toBe(true);
  expect(billingEmailAllowed(member, { APP_ENV: "staging" })).toBe(true);
});

it("skips reserved .invalid addresses when sending to everyone", () => {
  expect(billingEmailAllowed("tg_123@users.telegram.invalid", { VERCEL_ENV: "preview" })).toBe(false);
  expect(billingEmailAllowed("anna@example.invalid", { VERCEL_ENV: "preview" })).toBe(false);
});

it("sends to every paying member in production too, and keeps local development to the test inboxes", () => {
  const local = { MEMBERSHIP_TEST_EMAILS: "tester@example.com" };
  expect(billingEmailAllowed(member, local)).toBe(false);
  expect(billingEmailAllowed("Tester@example.com", local)).toBe(true);
  expect(billingEmailAllowed(member, { VERCEL_ENV: "production" })).toBe(true);
  expect(billingEmailAllowed("tg_123@users.telegram.invalid", { VERCEL_ENV: "production" })).toBe(false);
});
