import { confirmationStage } from "../listing-reconfirmation";
import { limitedTextCorrection, priceIsUnchangedOrLower } from "../listing-edit-entitlement";
import { describe, expect, it } from "vitest";
import { contribution, plannedTermination, renewalGraceEnd, membershipPaymentsEnabled, unpaidEndsAt, unusedContribution } from "../membership-contract";
import { reminderKind } from "../membership-mail";
import { chargingStartDay } from "../publishing-rights";
import { amountToCents } from "../stripe-membership";

describe("annual membership test contract", () => {
  it.each([[10, 1000], [25, 2500], [50, 5000], ["12,50", 1250], ["9.99", null], ["10.001", null]])(
    "validates the contribution %s", (amount, cents) => expect(amountToCents(amount)).toBe(cents),
  );

  it("enables membership payments only in sandbox mode with a test key and full configuration", () => {
    const env = { MEMBERSHIP_PAYMENTS: "sandbox", STRIPE_SECRET_KEY: "rk_test_example", STRIPE_WEBHOOK_SECRET: "whsec_example", STRIPE_MEMBERSHIP_PRODUCT: "prod_example" };
    expect(membershipPaymentsEnabled(env)).toBe(true);
    expect(membershipPaymentsEnabled({ ...env, STRIPE_SECRET_KEY: "rk_live_example" })).toBe(false);
    expect(membershipPaymentsEnabled({ ...env, MEMBERSHIP_PAYMENTS: "off" })).toBe(false);
    expect(membershipPaymentsEnabled({ ...env, MEMBERSHIP_PAYMENTS: undefined })).toBe(false);
    expect(membershipPaymentsEnabled({ ...env, MEMBERSHIP_PAYMENTS: "live" })).toBe(false);
    expect(membershipPaymentsEnabled({ ...env, MEMBERSHIP_PAYMENTS: "1" })).toBe(false);
  });

  it("uses the first term end or one calendar month after that term", () => {
    const first = new Date("2027-12-10T12:00:00Z");
    expect(plannedTermination(new Date("2027-05-01T12:00:00Z"), first)).toEqual(first);
    expect(plannedTermination(new Date("2028-01-31T12:00:00Z"), first).toISOString()).toBe("2028-02-29T12:00:00.000Z");
  });

  it("anchors grace to the original renewal date and sends reminders on Berlin dates", () => {
    const renewal = new Date("2027-07-31T12:00:00Z");
    expect(renewalGraceEnd(renewal).toISOString()).toBe("2027-08-14T12:00:00.000Z");
    expect(reminderKind(new Date("2027-07-01T12:00:00Z"), renewal)).toBe("30");
    expect(reminderKind(new Date("2027-07-24T12:00:00Z"), renewal)).toBe("7");
    expect(reminderKind(new Date("2027-07-25T12:00:00Z"), renewal)).toBeNull();
  });

  it("takes the launch end from CHARGING_STARTS alone and formats localized contributions", () => {
    expect(chargingStartDay({ CHARGING_STARTS: "2027-02-12", MEMBERSHIP_LAUNCH_START: "2027-01-01" }))
      .toBe(chargingStartDay({ CHARGING_STARTS: "2027-02-12" }));
    expect(contribution(1250, "en")).toBe("€12.50");
    expect(contribution(1250, "de")).toBe("12,50 €");
  });
  it("calculates refundable days across leap years using the actual contribution", () => {
    const start = new Date("2028-01-01T10:00:00Z");
    const end = new Date("2029-01-01T10:00:00Z");
    expect(unusedContribution(5000, start, end, new Date("2028-07-02T10:00:00Z"))).toBe(2500);
    expect(unusedContribution(1000, start, end, new Date("2028-12-31T10:00:00Z"))).toBe(3);
    expect(unusedContribution(5000, start, end, end)).toBe(0);
    expect(unpaidEndsAt(start).toISOString()).toBe("2028-01-31T10:00:00.000Z");
  });

  it("uses the last day before first renewal for the initial term and adds a month afterward", () => {
    const end = new Date("2028-03-01T10:00:00Z");
    expect(plannedTermination(new Date("2028-02-29T22:58:00Z"), end)).toEqual(end);
    expect(plannedTermination(new Date("2028-03-01T11:00:00Z"), end).toISOString()).toBe("2028-04-01T10:00:00.000Z");
  });

  it("allows reductions and small corrections while holding the text baseline", () => {
    expect(priceIsUnchangedOrLower(25, 20)).toBe(true);
    expect(priceIsUnchangedOrLower(25, 30)).toBe(false);
    expect(priceIsUnchangedOrLower(null, 20)).toBe(false);
    const baseline = "Quiet room facing the garden";
    expect(limitedTextCorrection(baseline, "Quiet room facing the gardens")).toBe(true);
    expect(limitedTextCorrection(baseline, "Sunny apartment near the station")).toBe(false);
  });

  it("moves existing posts to the 28-day cycle, with a reminder and three-day grace", () => {
    const initial = new Date("2027-01-01T12:00:00Z");
    expect(confirmationStage(initial, new Date("2027-01-14T12:00:00Z"))).toBe("current");
    expect(confirmationStage(initial, new Date("2027-01-18T12:00:00Z"))).toBe("current");
    expect(confirmationStage(initial, new Date("2027-01-28T12:00:00Z"))).toBe("current");
    expect(confirmationStage(initial, new Date("2027-01-28T23:00:00Z"))).toBe("request");
    expect(confirmationStage(initial, new Date("2027-01-30T12:00:00Z"))).toBe("request");
    expect(confirmationStage(initial, new Date("2027-01-31T12:00:00Z"))).toBe("remind");
    expect(confirmationStage(initial, new Date("2027-02-01T12:00:00Z"))).toBe("pause");
  });

});
