import { afterEach, describe, expect, it, vi } from "vitest";
import { amountToCents, hasInvoiceReference, membershipBillingAddressCollection, membershipInvoiceUrl, startCheckout } from "../stripe-membership";

const api = vi.hoisted(() => ({
  checkout: { sessions: { retrieve: vi.fn(), create: vi.fn() } },
  invoices: { retrieve: vi.fn() },
}));
vi.mock("stripe", () => ({ default: class { constructor() { return api; } } }));

afterEach(() => vi.unstubAllEnvs());

describe("membership invoices", () => {
  it.each([10, 25, 50, 250, 250.01])("keeps €%s available and selects billing collection", (amount) => {
    const cents = amountToCents(amount)!;
    expect(cents).toBe(Math.round(amount * 100));
    vi.stubEnv("STRIPE_SIMPLIFIED_INVOICES", "");
    expect(membershipBillingAddressCollection(cents)).toBe("required");
    vi.stubEnv("STRIPE_SIMPLIFIED_INVOICES", "1");
    expect(membershipBillingAddressCollection(cents)).toBe(amount <= 250 ? "auto" : "required");
  });

  it("only recognises recurring invoice and legacy test checkout references", () => {
    expect(hasInvoiceReference("renewal:sub_member:in_paid")).toBe(true);
    expect(hasInvoiceReference("cs_test_payment")).toBe(true);
    expect(hasInvoiceReference("cs_live_payment")).toBe(false);
    expect(hasInvoiceReference("administrator")).toBe(false);
  });
  it("uses the original test invoice PDF and checks legacy ownership", async () => {
    vi.stubEnv("STRIPE_SECRET_KEY", "sk_test_mock");
    api.invoices.retrieve.mockResolvedValue({
      livemode: false, status: "paid", invoice_pdf: "https://pay.stripe.com/invoice/sample/pdf",
    });
    api.checkout.sessions.retrieve.mockResolvedValue({
      livemode: false, client_reference_id: "member", payment_status: "paid", invoice: "in_paid",
    });
    expect(await membershipInvoiceUrl("member", "renewal:sub_member:in_paid")).toMatch(/stripe\.com/);
    expect(await membershipInvoiceUrl("member", "cs_test_payment")).toMatch(/stripe\.com/);
    expect(await membershipInvoiceUrl("someone-else", "cs_test_payment")).toBeNull();
    api.invoices.retrieve.mockResolvedValue({ livemode: true, status: "paid", invoice_pdf: "https://pay.stripe.com/invoice/sample/pdf" });
    expect(await membershipInvoiceUrl("member", "renewal:sub_member:in_paid")).toBeNull();
  });

  it("requests Stripe invoice creation and standard billing details on a €250.01 one-time test payment", async () => {
    vi.stubEnv("STRIPE_SECRET_KEY", "sk_test_mock");
    vi.stubEnv("STRIPE_SIMPLIFIED_INVOICES", "1");
    api.checkout.sessions.create.mockResolvedValue({ url: "https://checkout.stripe.test/demo" });
    await startCheckout("member", 25001);
    expect(api.checkout.sessions.create).toHaveBeenLastCalledWith(expect.objectContaining({
      invoice_creation: { enabled: true },
      automatic_tax: { enabled: true },
      line_items: [expect.objectContaining({ price_data: expect.objectContaining({ unit_amount: 25001, tax_behavior: "inclusive" }) })],
      billing_address_collection: "required",
      name_collection: { individual: { enabled: true }, business: { enabled: true, optional: true } },
    }));
  });

});
