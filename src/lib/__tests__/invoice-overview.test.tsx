import { renderToStaticMarkup } from "react-dom/server";
import type Stripe from "stripe";
import { expect, it, vi } from "vitest";

const list = vi.hoisted(() => vi.fn());
vi.mock("../invoice-list", () => ({ invoiceFilters: [], listMembershipInvoices: list }));

import { InvoiceOverview } from "@/components/invoice-overview";

const record = (number: string, credited: number) => ({
  owner: { id: "u_eli", name: "Eli" }, option: "mighty",
  invoice: { id: `in_${number}`, number, currency: "eur", status: "paid", created: 1797206400, total: 3000,
    status_transitions: {}, lines: { data: [] }, post_payment_credit_notes_amount: credited } as unknown as Stripe.Invoice,
});

it("shows what was refunded next to the status, and nothing on other invoices", async () => {
  list.mockResolvedValue([record("0001", 3000), record("0002", 1984), record("0003", 0)]);
  const rows = renderToStaticMarkup(await InvoiceOverview({ filters: {}, canExport: true })).split("<tr").slice(2);
  expect(rows).toHaveLength(3);
  expect(rows[0]).toContain("paid<br/>Refunded €30.00");
  expect(rows[1]).toContain("paid<br/>Refunded €19.84");
  expect(rows[2]).not.toContain("Refunded");
});
