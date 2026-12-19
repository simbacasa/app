import { describe, expect, it } from "vitest";
import { communityActivationPending, eligibleForActivation, inFreeLaunch, parseJoiningAmount } from "../community-activation-policy";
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

  it("treats everything before CHARGING_STARTS as the free launch, across Berlin daylight saving", () => {
    const env = { CHARGING_STARTS: "2027-04-03" };
    expect(inFreeLaunch(new Date("2026-10-01T12:00:00Z"), env)).toBe(true);
    expect(inFreeLaunch(new Date("2027-04-02T21:59:59Z"), env)).toBe(true);
    expect(inFreeLaunch(new Date("2027-04-02T22:00:00Z"), env)).toBe(false);
    expect(inFreeLaunch(base.joinRequestedAt, env)).toBe(true);
    expect(inFreeLaunch(approvedAt, env)).toBe(false);
    expect(inFreeLaunch(base.joinRequestedAt, {})).toBe(false);
    expect(inFreeLaunch(base.joinRequestedAt, { CHARGING_STARTS: "soon" })).toBe(false);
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

it("accepts zero or whole-euro joining contributions including amounts above €5", () => {
  for (const euros of [0, 1, 2, 3, 4, 5, 6, 20, 999999]) {
    expect(parseJoiningAmount(String(euros))).toBe(euros * 100);
  }
  for (const invalid of ["0.50", "1.5", "2,50", "5.01", "1000000", "-1", "", null]) {
    expect(parseJoiningAmount(invalid)).toBeNull();
  }
});
