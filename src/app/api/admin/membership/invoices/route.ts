import { zipSync } from "fflate";
import { requireHqFreshOwner, recordHqAudit } from "@/lib/hq-session";
import { authErrorResponse } from "@/lib/session";
import { invoiceCSV, invoiceFilters, listMembershipInvoices, type InvoiceFilters } from "@/lib/invoice-list";
import { invoiceFilename, invoiceHeaders, invoicePdf } from "@/lib/membership-invoice-records";

export async function POST(request: Request) {
  try {
    const actor = await requireHqFreshOwner();
    const form = await request.formData();
    const filters: InvoiceFilters = {};
    for (const field of invoiceFilters) {
      const value = form.get(field);
      if (typeof value === "string" && value.trim()) filters[field] = value.trim().slice(0, 100);
    }
    const format = form.get("format");
    if (format !== "csv" && format !== "zip") return new Response("Unsupported export.", { status: 400, headers: invoiceHeaders });
    if (format === "zip" && (!filters.from || !filters.to)) throw new RangeError("Choose a start and end date.");
    const records = await listMembershipInvoices(filters);
    if (!records?.length) return new Response("No matching invoices.", { status: 404, headers: invoiceHeaders });
    await recordHqAudit(actor.id, `membership-invoice-export-${format}`, null, `${records.length} invoices`);
    const mode = records[0].invoice.livemode ? "live" : "sandbox";
    if (format === "csv") {
      const iso = (value?: number | null) => value == null ? "" : new Date(value * 1000).toISOString();
      const contents = invoiceCSV([
        ["Stripe mode", "Invoice", "Member", "Issue date (UTC)", "Paid at (UTC)", "Description", "Contribution", "Total (minor units)", "Currency",
          "Tax (minor units)", "Paid (minor units)", "Outstanding (minor units)", "Pre-payment credits (minor units)",
          "Post-payment credits (minor units)", "Status", "Type", "Billing period start (UTC)", "Billing period end (UTC)"],
        ...records.map(({ invoice, owner, option }) => {
          const period = invoice.lines.data[0]?.period;
          return [mode, invoice.number, owner.name ?? owner.id, iso(invoice.status_transitions.finalized_at ?? invoice.created),
            iso(invoice.status_transitions.paid_at), invoice.description ?? invoice.lines.data[0]?.description, option, invoice.total,
            invoice.currency, invoice.total_taxes?.length ? invoice.total_taxes.reduce((sum, tax) => sum + tax.amount, 0) : null,
            invoice.amount_paid, invoice.amount_remaining, invoice.pre_payment_credit_notes_amount, invoice.post_payment_credit_notes_amount,
            invoice.status, invoice.billing_reason, iso(period?.start), iso(period?.end)];
        }),
      ]);
      return new Response(contents, { headers: { ...invoiceHeaders, "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="simbacasa-invoices-${mode}.csv"` } });
    }
    if (records.length > 50) throw new RangeError("Choose a date range with no more than 50 invoices for a ZIP download.");
    const files: Record<string, Uint8Array> = {};
    for (const { invoice } of records) {
      const name = invoiceFilename(invoice);
      files[Object.hasOwn(files, name) ? `${invoice.id}-${name}` : name] = await invoicePdf(invoice);
    }
    return new Response(new Uint8Array(zipSync(files, { level: 0 })), { headers: {
      ...invoiceHeaders, "Content-Type": "application/zip", "Content-Disposition": `attachment; filename="simbacasa-invoices-${mode}.zip"`,
    } });
  } catch (error) {
    return authErrorResponse(error) ?? (error instanceof RangeError ?
      new Response(error.message, { status: 400, headers: invoiceHeaders }) :
      new Response("Invoice export is temporarily unavailable.", { status: 502, headers: invoiceHeaders }));
  }
}
