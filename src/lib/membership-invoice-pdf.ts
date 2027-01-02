import { documentMint as mint, documentPetrol as petrol, drawMembershipPdfBrand, registerMembershipPdfFonts } from "./membership-pdf-brand";
import PDFDocument from "pdfkit";
import type Stripe from "stripe";
import { SERVICE_PHONE } from "./service-phone";

const cream = "#f8f3e7";

export const invoiceDate = (time?: number | null) => time == null ? "—" :
  new Intl.DateTimeFormat("en-GB", { dateStyle: "long", timeZone: "UTC" }).format(time * 1000);

export function invoiceMoney(amount: number, currency: string) {
  const format = new Intl.NumberFormat("en", { style: "currency", currency });
  const units = format.resolvedOptions().maximumFractionDigits ?? 2;
  // Stripe uses two API decimal places for ISK and UGX despite their display precision.
  return format.format(amount / 10 ** (["isk", "ugx"].includes(currency) ? 2 : units));
}

export function stripeInvoiceLink(value?: string | null) {
  if (!value || !URL.canParse(value)) return null;
  const url = new URL(value);
  return url.protocol === "https:" && url.hostname.endsWith(".stripe.com") && !url.username && !url.password ? url.href : null;
}

export function renderMembershipInvoice(invoice: Stripe.Invoice, lines: Stripe.InvoiceLineItem[], credits: Stripe.CreditNote[] = []) {
  const doc = new PDFDocument({ size: "A4", margins: { top: 105, bottom: 116, left: 47, right: 47 }, bufferPages: true,
    info: { Title: `Invoice ${invoice.number ?? ""}`, Author: "SimbaCasa" } });
  const chunks: Buffer[] = [];
  const buffer = new Promise<Buffer>((resolve, reject) => {
    doc.on("data", chunk => chunks.push(chunk));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);
  });
  const font = (name: string, size: number) => doc.font(name).fontSize(size).fillColor(petrol);
  registerMembershipPdfFonts(doc);
  const x = 47;
  const width = doc.page.width - x * 2;
  const money = (amount: number) => invoiceMoney(amount, invoice.currency);
  const title = (label: string) => {
    if (doc.y + 55 > doc.page.height - doc.page.margins.bottom) doc.addPage();
    const y = doc.y;
    doc.rect(x, y, width, 25).fillAndStroke(mint, petrol);
    font("pixel", 15).text(label, x + 10, y + 6, { lineBreak: false });
    doc.x = x;
    doc.y = y + 34;
  };
  const entry = (label: string, value: string) => {
    font("body", 10).text(`${label}: ${value}`, x, doc.y, { width });
    doc.moveDown(0.35);
  };
  const headingTop = doc.y;
  font("display", 30).text(invoice.status === "draft" ? "Draft invoice" : "Invoice", x, headingTop, { width: 235 });
  doc.y = headingTop;
  for (const [label, value] of [
    ["Invoice no.", invoice.number ?? "Not assigned"],
    ["Date of issue", invoiceDate(invoice.status_transitions.finalized_at ?? invoice.created)],
    ...(invoice.due_date ? [["Date due", invoiceDate(invoice.due_date)]] : []),
    ["Status", invoice.status ?? "Unknown"],
    ...(invoice.status_transitions.paid_at ? [["Paid on", invoiceDate(invoice.status_transitions.paid_at)]] : []),
  ]) font("body", 10).text(`${label}: ${value}`, x + 250, doc.y, { width: width - 250, align: "right" });
  doc.y = Math.max(doc.y, headingTop + 43) + 10;
  font("pixel", 13).text("BILL TO", x, doc.y, { width });
  const address = invoice.customer_address;
  for (const line of [invoice.customer_name, address?.line1, address?.line2,
    [address?.postal_code, address?.city, address?.state, address?.country].filter(Boolean).join(" "),
    invoice.customer_email, ...(invoice.customer_tax_ids ?? []).map(tax => tax.value)]) {
    if (line) font("body", 10).text(line, x, doc.y, { width });
  }
  doc.moveDown();
  title(invoice.metadata?.purpose === "community-joining" ? "Your joining contribution" : "Your membership invoice");
  const summaryTop = doc.y;
  doc.rect(x, summaryTop, width, 51).fill(cream);
  font("display", 20).text(money(invoice.status === "paid" ? invoice.amount_paid : invoice.amount_remaining), x + 10, summaryTop + 8, { lineBreak: false });
  font("body", 10).text(invoice.status === "paid" ? "Amount paid" : "Amount remaining", x + 10, summaryTop + 34, { lineBreak: false });
  const url = stripeInvoiceLink(invoice.hosted_invoice_url);
  if (url) font("body", 10).text("View original Stripe invoice", x + width - 190, summaryTop + 20, { link: url, underline: true, lineBreak: false });
  doc.y = summaryTop + 62;
  function lineHeader() {
    title("Description");
    const bodyTop = doc.y;
    for (const [label, offset] of [["Qty", 260], ["Unit price", 334], ["Amount", 420]] as const) {
      font("pixel", 13).text(label, x + offset, bodyTop - 28, { width: 70, align: "right", lineBreak: false });
    }
    doc.y = bodyTop;
  }
  lineHeader();
  for (const line of lines) {
    font("body", 10);
    const description = line.description ?? "Invoice item";
    const needed = doc.heightOfString(description, { width: 245 }) + 34;
    if (doc.y + needed > doc.page.height - doc.page.margins.bottom && needed < 500) {
      doc.addPage();
      lineHeader();
    }
    const top = doc.y;
    for (const [value, offset] of [
      [line.quantity == null ? "—" : String(line.quantity), 260],
      [line.pricing?.unit_amount_decimal != null ? money(Number(line.pricing.unit_amount_decimal)) : "—", 334],
      [money(line.amount), 420],
    ] as const) font("body", 10).text(value, x + offset, top, { width: 70, align: "right", lineBreak: false });
    font("body", 10).text(description, x + 9, top, { width: 245 });
    font("body", 9).text(`${invoiceDate(line.period.start)} – ${invoiceDate(line.period.end)}`, x + 9, doc.y, { width: 245 });
    doc.moveDown(0.5);
  }
  title("Totals");
  entry("Subtotal", money(invoice.subtotal));
  for (const discount of invoice.total_discount_amounts ?? []) entry("Discount", money(discount.amount));
  for (const tax of invoice.total_taxes ?? []) {
    entry(`Tax · ${tax.tax_behavior}`, money(tax.amount));
  }
  entry("Total", money(invoice.total));
  entry("Amount paid", money(invoice.amount_paid));
  entry("Amount remaining", money(invoice.amount_remaining));
  for (const credit of credits) {
    const link = stripeInvoiceLink(credit.pdf);
    font("body", 10).text(`Credit note ${credit.number} (${credit.status}): ${money(credit.total)}`, x, doc.y, {
      width, ...(link ? { link, underline: true } : {}),
    });
    doc.moveDown(0.35);
  }
  for (const tax of invoice.account_tax_ids ?? []) {
    if (typeof tax !== "string" && "value" in tax) entry(`Issuer tax ID (${tax.type})`, tax.value);
  }
  if (invoice.footer) font("body", 9).text(invoice.footer, x, doc.y, { width });
  const { count } = doc.bufferedPageRange();
  for (let page = 0; page < count; page++) {
    doc.switchToPage(page);
    drawMembershipPdfBrand(doc, x, x + width);
    const footer = doc.page.height - 98;
    doc.moveTo(x, footer).lineTo(x + width, footer).strokeColor(petrol).lineWidth(0.5).stroke();
    font("pixel", 11).text("ISSUED BY", x, footer + 8, { lineBreak: false });
    font("body", 8).text("Space Time Studios UG (haftungsbeschränkt)", x, footer + 23, { lineBreak: false });
    font("body", 8).text("Mariannenplatz 21c, 10997 Berlin, Germany", x, footer + 36, { lineBreak: false });
    font("body", 8).text("Amtsgericht Charlottenburg · HRB 293058 B", x, footer + 49, { lineBreak: false });
    font("body", 8).text(`hello@simbacasa.com · ${SERVICE_PHONE}`, x, footer + 62, { lineBreak: false });
    font("display", 9).text("Born in Berlin. At home in the world.", x + 270, footer + 22, { lineBreak: false });
    font("pixel", 11).text(`Page ${page + 1} of ${count}`, x + width - 64, footer + 8, { lineBreak: false });
  }
  doc.end();
  return buffer;
}
