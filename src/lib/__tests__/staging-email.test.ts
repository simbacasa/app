import { expect, it } from "vitest";
import { membershipTestEmails, membershipTestInbox } from "../membership-contract";

it("permits only explicitly approved inboxes in staging and defaults to no recipients", () => {
  const staging = { APP_ENV: "staging", MEMBERSHIP_TEST_EMAILS: "different@example.com" };
  expect(membershipTestEmails(staging)).toEqual([]);
  const approved = { ...staging, STAGING_EMAIL_DELIVERY: "on", STAGING_TRANSACTIONAL_EMAIL_RECIPIENTS: " Hello@SimbaCasa.com, other@example.invalid " };
  expect(membershipTestInbox("hello@simbacasa.com", approved)).toBe(true);
  expect(membershipTestInbox("other@example.invalid", approved)).toBe(false);
  expect(membershipTestInbox("different@example.com", approved)).toBe(false);
});

it("keeps the existing test recipient setting in the production lane", () => {
  expect(membershipTestEmails({
    VERCEL_ENV: "production",
    MEMBERSHIP_TEST_EMAILS: "old-test@example.com",
    STAGING_TRANSACTIONAL_EMAIL_RECIPIENTS: "hello@simbacasa.com",
  })).toEqual(["old-test@example.com"]);
});
