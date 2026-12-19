import { afterEach, describe, expect, it, vi } from "vitest";
import type Stripe from "stripe";
import { renewalHostedInvoice, renewalNeedsConfirmation, renewalRecoveryEmail } from "../membership-recovery";
import { renderDeliveryEmail } from "../transactional-email/render";

const expected = { invoiceId: "in_test", customerId: "cus_member", subscriptionId: "sub_member" };
const invoice = {
  id: expected.invoiceId, livemode: false, status: "open", amount_remaining: 2500,
  customer: expected.customerId, billing_reason: "subscription_cycle",
  parent: { subscription_details: { subscription: expected.subscriptionId } },
  hosted_invoice_url: "https://invoice.stripe.com/i/test",
} as Stripe.Invoice;

afterEach(() => vi.unstubAllEnvs());

describe("membership renewal recovery", () => {
  it("uses the current payment state when a decline event accompanies an authentication request", () => {
    const withIntent = (status: string) => ({ ...invoice, payments: { data: [
      { status: "open", payment: { payment_intent: { status } } },
    ] } }) as Stripe.Invoice;
    expect(renewalNeedsConfirmation(withIntent("requires_action"), "invoice.payment_failed")).toBe(true);
    expect(renewalNeedsConfirmation(withIntent("requires_payment_method"), "invoice.payment_action_required")).toBe(false);
    expect(renewalNeedsConfirmation(invoice, "invoice.payment_failed")).toBe(false);
  });

  it("opens only the matching outstanding Sandbox renewal on Stripe's invoice host", () => {
    expect(renewalHostedInvoice(invoice, expected)).toBe(invoice.hosted_invoice_url);
    for (const mismatch of [{ livemode: true }, { status: "paid" }, { amount_remaining: 0 },
      { customer: "cus_other" }, { hosted_invoice_url: "https://invoice.stripe.com.example.org/i/test" }]) {
      expect(renewalHostedInvoice({ ...invoice, ...mismatch } as Stripe.Invoice, expected)).toBeNull();
    }
    expect(renewalHostedInvoice(invoice, { ...expected, subscriptionId: "sub_other" })).toBeNull();
  });

  it("renders distinct single-language confirmation and recovery messages with the resumable link", () => {
    vi.stubEnv("BETTER_AUTH_URL", "https://staging.simbacasa.com");
    const pending = renewalRecoveryEmail("renewal-confirmation-required", invoice.id);
    const email = renderDeliveryEmail(pending.design, pending.text);
    expect(email.html).toContain("Confirm payment");
    expect(email.html).not.toContain("Zahlung bestätigen");
    expect(email.html).toContain("/profile/membership?lang=en&amp;recover=in_test");
    const recovered = renewalRecoveryEmail("renewal-recovered", invoice.id);
    const confirmation = renderDeliveryEmail(recovered.design, recovered.text);
    expect(confirmation.text).toContain("Your renewal payment went through");
    expect(confirmation.text).not.toContain("recover=in_test");
  });
});
