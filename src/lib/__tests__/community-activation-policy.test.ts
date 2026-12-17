import { describe, expect, it } from "vitest";
import { communityActivationPending, eligibleForActivation, inFreeLaunch } from "../community-activation-policy";
import { isRecurringContribution, recurringContributionCents } from "../membership-contribution";

const approvedAt = new Date("2027-04-04T11:00:00Z");
const base = {
  isBanned: false, memberStatus: "member", idCheckStatus: "verified", accountEmailVerifiedAt: approvedAt,
  communityEntrySource: "invitation", communityApprovedAt: approvedAt, communityActivationRequired: true,
  communityActivatedAt: null, joinRequestedAt: new Date("2027-03-20T08:00:00Z"),
} as const;

describe("community activation", () => {
  it("only starts activation after approved email- and ID-verified applications", () => {
    expect(eligibleForActivation(base)).toBe(true);
    for (const change of [{ isBanned: true }, { memberStatus: "pending" }, { memberStatus: "rejected" },
      { idCheckStatus: "submitted" }, { accountEmailVerifiedAt: null }, { communityEntrySource: null },
      { communityApprovedAt: null }, { joinRequestedAt: null }, { communityActivatedAt: approvedAt },
      { communityActivationRequired: false }] as const) {
      expect(eligibleForActivation({ ...base, ...change })).toBe(false);
    }
    expect(communityActivationPending({ communityActivationRequired: false })).toBe(false);
    expect(communityActivationPending(base)).toBe(true);
  });

  it("keeps the joining cutoff separate from approval and publishing, across Berlin daylight saving", () => {
    const env = {
      MEMBERSHIP_LAUNCH_START: "2027-02-20", MEMBERSHIP_LAUNCH_END: "2027-04-03",
      MEMBERSHIP_LAUNCH_TIMEZONE: "Europe/Berlin", MEMBERSHIP_FREE_JOINING: "true",
    };
    expect(inFreeLaunch(new Date("2027-02-19T22:59:59Z"), "joining", env)).toBe(false);
    expect(inFreeLaunch(new Date("2027-02-19T23:00:00Z"), "joining", env)).toBe(true);
    expect(inFreeLaunch(new Date("2027-04-02T21:59:59Z"), "joining", env)).toBe(true);
    expect(inFreeLaunch(new Date("2027-04-02T22:00:00Z"), "joining", env)).toBe(false);
    expect(inFreeLaunch(base.joinRequestedAt, "joining", env)).toBe(true);
    expect(inFreeLaunch(approvedAt, "joining", env)).toBe(false);
    expect(inFreeLaunch(base.joinRequestedAt, "publishing", env)).toBe(false);
    expect(inFreeLaunch(base.joinRequestedAt, "publishing", { ...env, MEMBERSHIP_FREE_PUBLISHING: "true" })).toBe(true);
    expect(inFreeLaunch(base.joinRequestedAt, "joining", { ...env, MEMBERSHIP_LAUNCH_END: "2027-04-04" })).toBe(false);
  });
});

describe("recurring contributions", () => {
  it("validates the interval and whole-euro minimum independently", () => {
    expect(isRecurringContribution(500, "month")).toBe(true);
    expect(isRecurringContribution(3000, "year")).toBe(true);
    expect(isRecurringContribution(2000, "year")).toBe(true);
    expect(isRecurringContribution(1900, "year")).toBe(false);
    expect(isRecurringContribution(499, "month")).toBe(false);
    expect(recurringContributionCents("40", "year")).toBe(4000);
    expect(recurringContributionCents("12", "month")).toBe(1200);
    expect(recurringContributionCents("5.50", "month")).toBeNull();
    expect(recurringContributionCents("30,50", "year")).toBeNull();
  });
});
