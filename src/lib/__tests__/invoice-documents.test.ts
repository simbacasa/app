import { describe, expect, it } from "vitest";
import type Stripe from "stripe";
import { invoiceMoney, renderMembershipInvoice, stripeInvoiceLink } from "../membership-invoice-pdf";
import { invoiceCSV } from "../invoice-list";

describe("branded invoice documents", () => {
  it("uses the original currency and refuses external invoice redirects", () => {
    expect(invoiceMoney(7640, "eur")).toBe("€76.40");
    expect(invoiceMoney(1200, "jpy")).toBe("¥1,200");
    expect(stripeInvoiceLink("https://invoice.stripe.com/example")).toBe("https://invoice.stripe.com/example");
    expect(stripeInvoiceLink("https://invoice.stripe.com.example.test/a")).toBeNull();
    expect(stripeInvoiceLink("http://invoice.stripe.com/a")).toBeNull();
  });

  it("exports exact minor units and neutralises spreadsheet formulas in text fields", () => {
    expect(invoiceCSV([["=1+1", 'Quoted "description"', -1230, null]])).toBe(
      `"'=1+1","Quoted ""description""","-1230",""\r\n`,
    );
  });

  it("creates an A4 document with a clickable original link", async () => {
    const invoice = { number: "DEMO-0001", currency: "eur", status: "open", created: 1797206400,
      status_transitions: {}, amount_paid: 0, amount_remaining: 7640, subtotal: 7640, total: 7640,
      hosted_invoice_url: "https://invoice.stripe.com/example",
    } as Stripe.Invoice;
    const result = await renderMembershipInvoice(invoice, []);
    expect(result.subarray(0, 4).toString()).toBe("%PDF");
    expect(result.toString("latin1")).toContain("/MediaBox [0 0 595.28 841.89]");
    expect(result.toString("latin1")).toContain("/URI (https://invoice.stripe.com/example)");
  });
});
