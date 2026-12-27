import Link from "next/link";
import { invoiceDate, invoiceMoney } from "@/lib/membership-invoice-pdf";
import { invoiceFilters, listMembershipInvoices, type InvoiceFilters } from "@/lib/invoice-list";

const contributions = { happy: "Happy Roar", mighty: "Mighty Roar", custom: "Supporter Roar" };
const input = "field w-full";

export async function InvoiceOverview({ filters, canExport }: { filters: InvoiceFilters; canExport: boolean }) {
  const search = new URLSearchParams();
  for (const key of invoiceFilters) if (filters[key]) search.set(key, filters[key]);
  let records: Awaited<ReturnType<typeof listMembershipInvoices>> = null;
  let error: string | undefined;
  try {
    records = await listMembershipInvoices(filters);
  } catch (issue) {
    error = issue instanceof RangeError ? issue.message : "Stripe invoices are temporarily unavailable.";
  }

  return <section aria-labelledby="membership-invoices" className="space-y-4">
    <h2 id="membership-invoices" className="v6-h2">Invoices</h2>
    {records?.[0]?.invoice.livemode === false && <p className="text-sm">Stripe sandbox invoices</p>}
    <form className="grid gap-3 sm:grid-cols-3">
      <input type="hidden" name="tab" value="invoices" />
      {([["from", "From", "date"], ["to", "To", "date"], ["number", "Invoice number", "text"], ["member", "Member", "text"]] as const).map(([field, label, type]) =>
        <label key={field}>{label}<input className={input} name={field} type={type} defaultValue={filters[field]} maxLength={100} /></label>)}
      <label>Payment status<select className={input} name="status" defaultValue={filters.status ?? ""}>
        <option value="">All statuses</option>
        {["draft", "open", "paid", "uncollectible", "void"].map(status => <option key={status}>{status}</option>)}
      </select></label>
      <label>Contribution<select className={input} name="option" defaultValue={filters.option ?? ""}>
        <option value="">All contributions</option>
        {Object.entries(contributions).map(([option, name]) => <option key={option} value={option}>{name}</option>)}
      </select></label>
      <label>Transaction type<select className={input} name="type" defaultValue={filters.type ?? ""}>
        <option value="">All transaction types</option>
        <option value="subscription_create">Initial subscription</option>
        <option value="subscription_cycle">Renewal</option>
        <option value="subscription_update">Subscription adjustment</option>
        <option value="manual">One-off invoice</option>
      </select></label>
      <label>Sort by<select className={input} name="sort" defaultValue={filters.sort ?? ""}>
        <option value="">Newest first</option><option value="oldest">Oldest first</option>
        <option value="number">Invoice number</option><option value="member">Member</option>
      </select></label>
      <button className="btn btn-secondary self-end">Apply filters</button>
    </form>
    {error && <p role="status">{error}</p>}
    {!error && records === null && <p>Stripe invoice access is unavailable in this environment.</p>}
    {records?.length === 0 && <p>No invoices match these filters.</p>}
    {!!records?.length && <>
      {canExport ? <form method="post" action="/api/admin/membership/invoices" className="flex flex-wrap gap-3">
        {[...search].map(([key, value]) => <input key={key} type="hidden" name={key} value={value} />)}
        <button className="btn btn-secondary" name="format" value="csv">Export CSV</button>
        {filters.from && filters.to && <button className="btn btn-secondary" name="format" value="zip">Download date range as ZIP</button>}
      </form> : <p className="text-sm">Exports are unavailable while HQ is read-only.</p>}
      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead><tr>{["Invoice", "Member", "Dates", "Description", "Contribution", "Total / tax", "Status", "Billing period", "Actions"].map(heading =>
            <th key={heading} scope="col" className="p-2">{heading}</th>)}</tr></thead>
          <tbody>{records.map(({ invoice, owner, option }) => {
            const href = `/api/admin/membership/invoices/${invoice.id}`;
            const period = invoice.lines.data[0]?.period;
            return <tr key={invoice.id} className="border-t border-line [&>td]:p-2">
              <td>{invoice.number ?? "Draft"}</td>
              <td><Link className="v6-link" href={`/admin/membership?member=${encodeURIComponent(owner.id)}`}>{owner.name ?? owner.id}</Link></td>
              <td>{invoiceDate(invoice.status_transitions.finalized_at ?? invoice.created)}{invoice.status_transitions.paid_at && <><br />Paid {invoiceDate(invoice.status_transitions.paid_at)}</>}</td>
              <td>{invoice.description ?? invoice.lines.data[0]?.description ?? "—"}</td>
              <td>{option && contributions[option as keyof typeof contributions] || "—"}</td>
              <td>{invoiceMoney(invoice.total, invoice.currency)}<br />{invoice.total_taxes?.length ? invoiceMoney(invoice.total_taxes.reduce((sum, tax) => sum + tax.amount, 0), invoice.currency) : "—"}</td>
              {/* Every refund we make gets a credit note, so the credited amount is the refunded amount. */}
              <td>{invoice.status}{invoice.post_payment_credit_notes_amount > 0 &&
                <><br />Refunded {invoiceMoney(invoice.post_payment_credit_notes_amount, invoice.currency)}</>}</td>
              <td>{invoiceDate(period?.start)} – {invoiceDate(period?.end)}</td>
              <td><a className="v6-link" href={href}>PDF</a>{(invoice.hosted_invoice_url || invoice.invoice_pdf) &&
                <> · <a className="v6-link" href={`${href}?original=1`}>Stripe</a></>}</td>
            </tr>;
          })}</tbody>
        </table>
      </div>
    </>}
  </section>;
}
