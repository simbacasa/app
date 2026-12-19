import { invoiceModeAvailable, invoiceOwners } from "./membership-invoice-records";
import { stripe } from "./stripe-membership";

export const invoiceFilters = ["from", "to", "status", "option", "type", "member", "number", "sort"] as const;
export type InvoiceFilters = Partial<Record<(typeof invoiceFilters)[number], string>>;

function date(value?: string) {
  if (!value) return undefined;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) throw new RangeError("Choose valid invoice dates.");
  const timestamp = Date.parse(value);
  if (!Number.isFinite(timestamp) || new Date(timestamp).toISOString().slice(0, 10) !== value) {
    throw new RangeError("Choose valid invoice dates.");
  }
  return timestamp / 1000;
}

export async function listMembershipInvoices(filters: InvoiceFilters) {
  const from = date(filters.from);
  const to = date(filters.to);
  if (from != null && to != null && from > to) throw new RangeError("The start date must precede the end date.");
  if (!invoiceModeAvailable()) return null;
  const resolve = await invoiceOwners();
  const records = [];
  let scanned = 0;
  for await (const invoice of stripe().invoices.list({ limit: 100,
    created: { ...(from == null ? {} : { gte: from }), ...(to == null ? {} : { lt: to + 86400 }) },
  })) {
    if (++scanned > 2000) throw new RangeError("Choose a shorter date range to search these invoices.");
    const record = resolve(invoice);
    if (!record) continue;
    if (filters.status && invoice.status !== filters.status) continue;
    if (filters.option && record.option !== filters.option) continue;
    if (filters.type && invoice.billing_reason !== filters.type) continue;
    if (filters.member && ![record.owner.id, record.owner.name].some(value => value?.toLowerCase().includes(filters.member!.toLowerCase()))) continue;
    if (filters.number && !invoice.number?.toLowerCase().includes(filters.number.toLowerCase())) continue;
    records.push(record);
  }
  if (filters.sort === "oldest") records.reverse();
  if (filters.sort === "number") records.sort((a, b) => (a.invoice.number ?? "").localeCompare(b.invoice.number ?? "", undefined, { numeric: true }));
  if (filters.sort === "member") records.sort((a, b) => (a.owner.name ?? a.owner.id).localeCompare(b.owner.name ?? b.owner.id));
  return records;
}

export function invoiceCSV(rows: (string | number | null | undefined)[][]) {
  return rows.map(row => row.map(value => {
    const raw = String(value ?? "");
    const text = typeof value === "string" && /^[\s]*[=+@-]|^[\t\r\n]/.test(raw) ? "'" + raw : raw;
    return '"' + text.replaceAll('"', '""') + '"';
  }).join(",")).join("\r\n") + "\r\n";
}
