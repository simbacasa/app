import { describe, expect, it } from "vitest";
import { contribution, plannedTermination, renewalGraceEnd, renewalTestEnabled } from "../membership-contract";
import { reminderKind } from "../membership-mail";
import { publishingRequiresPayment } from "../publishing-rights";
import { amountToCents } from "../stripe-membership";

describe("annual membership test contract", () => {
  it.each([[10, 1000], [25, 2500], [50, 5000], ["12,50", 1250], ["9.99", null], ["10.001", null]])(
    "validates the contribution %s", (amount, cents) => expect(amountToCents(amount)).toBe(cents),
  );

  it("only enables recurring payments with a test key and explicit configuration", () => {
    const env = { MEMBERSHIP_RENEWAL_TEST: "1", STRIPE_SECRET_KEY: "rk_test_example", STRIPE_WEBHOOK_SECRET: "whsec_example", STRIPE_MEMBERSHIP_PRODUCT: "prod_example" };
    expect(renewalTestEnabled(env)).toBe(true);
    expect(renewalTestEnabled({ ...env, STRIPE_SECRET_KEY: "rk_live_example" })).toBe(false);
    expect(renewalTestEnabled({ ...env, MEMBERSHIP_RENEWAL_TEST: "" })).toBe(false);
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

  it("supports separate paid publishing gates and localized contributions", () => {
    expect(publishingRequiresPayment("offer", { PAID_OFFERS_REQUIRED: "false" })).toBe(false);
    expect(publishingRequiresPayment("search", { PAID_OFFERS_REQUIRED: "false" })).toBe(true);
    expect(contribution(1250, "en")).toBe("€12.50");
    expect(contribution(1250, "de")).toBe("12,50 €");
  });
});
