import Stripe from "stripe";

const [fromText, toText, ...extra] = process.argv.slice(2);
const from = Date.parse(fromText) / 1000;
const to = Date.parse(toText) / 1000;
if (extra.length || !/^\d{4}-\d{2}-\d{2}$/.test(fromText ?? "") || !/^\d{4}-\d{2}-\d{2}$/.test(toText ?? "")
    || !Number.isFinite(from) || !Number.isFinite(to) || from >= to) {
  throw new Error("Provide an inclusive start and exclusive end date in YYYY-MM-DD.");
}

const key = process.env.STRIPE_SECRET_KEY;
const recurring = process.env.STRIPE_MEMBERSHIP_PRODUCT;
const joiningPriceId = process.env.STRIPE_COMMUNITY_JOINING_PRICE;
if (!/^(sk|rk)_test_/.test(key ?? "") || !recurring || !joiningPriceId) {
  throw new Error("Configure a sandbox Stripe key, recurring product and joining price.");
}

const stripe = new Stripe(key, { timeout: 15_000, maxNetworkRetries: 2 });
const joiningPrice = await stripe.prices.retrieve(joiningPriceId);
const idOf = value => typeof value === "string" ? value : value?.id;
const joining = idOf(joiningPrice.product);
if (joiningPrice.livemode || !joining || joining === recurring || joiningPrice.type !== "one_time"
    || joiningPrice.unit_amount !== 500 || joiningPrice.currency !== "eur" || joiningPrice.tax_behavior !== "inclusive") throw new Error("Unexpected sandbox joining price.");

const euCountries = new Set("AT BE BG HR CY CZ DK EE FI FR DE GR HU IE IT LV LT LU MT NL PL PT RO SK SI ES SE".split(" "));
const inPeriod = date => Number.isInteger(date) && date >= from && date < to;
const dateText = date => new Date(date * 1000).toISOString();
const vat = document => document.total_taxes?.reduce((sum, tax) => sum + tax.amount, 0) ?? null;
const cells = [
  "record_type", "date_utc", "stripe_reference", "invoice_reference", "payment_type", "currency",
  "billing_country", "customer_tax_id_present", "cross_border_eu_review", "automatic_tax_status",
  "gross_cents", "net_cents", "tax_cents", "cash_refunded_cents", "credit_note_linked", "refund_status",
];
const csv = values => values.map(value => '"' + String(value ?? "").replaceAll('"', '""') + '"').join(",");
console.log(csv(cells));

// Older invoices can receive refunds or credit notes in this reporting period.
for await (const invoice of stripe.invoices.list({ status: "paid", created: { lt: to }, limit: 100 })) {
  if (invoice.livemode) throw new Error("Live invoices are outside this export.");
  const productIds = new Set();
  for await (const line of stripe.invoices.listLineItems(invoice.id, { limit: 100 })) {
    productIds.add(idOf(line.pricing?.price_details?.product));
  }
  if (!productIds.has(recurring) && !productIds.has(joining)) continue;
  const paymentType = productIds.size !== 1 ? "mixed_review" : productIds.has(joining) ? "joining" : "recurring";
  const country = invoice.customer_address?.country?.toUpperCase() ?? null;
  const hasTaxId = Boolean(invoice.customer_tax_ids?.length);
  const review = !country ? "billing_country_missing"
    : country !== "DE" && euCountries.has(country) ? "cross_border_eu" : "";
  const context = [invoice.id, paymentType, invoice.currency, country, hasTaxId, review, invoice.automatic_tax?.status];
  const paid = invoice.status_transitions.paid_at;
  if (inPeriod(paid)) console.log(csv(["invoice", dateText(paid), invoice.id, ...context,
    invoice.total, invoice.total_excluding_tax, vat(invoice)]));

  const linkedRefunds = new Set();
  if (invoice.pre_payment_credit_notes_amount || invoice.post_payment_credit_notes_amount) {
    for await (const note of stripe.creditNotes.list({ invoice: invoice.id, limit: 100 })) {
      if (note.status !== "issued") continue;
      for (const refund of note.refunds) if (refund.type === "refund") linkedRefunds.add(idOf(refund.refund));
      if (inPeriod(note.created)) console.log(csv(["credit_note", dateText(note.created), note.id, ...context,
        -note.total, note.total_excluding_tax === null ? null : -note.total_excluding_tax,
        vat(note) === null ? null : -vat(note)]));
    }
  }

  const seen = new Set();
  for await (const payment of stripe.invoicePayments.list({ invoice: invoice.id, status: "paid", limit: 100 })) {
    const intent = idOf(payment.payment.payment_intent);
    const charge = idOf(payment.payment.charge);
    if (!intent && !charge) {
      // Unattributable cash movements need reconciliation with the original Stripe record.
      if (inPeriod(paid)) console.log(csv(["payment_source_review", dateText(paid), payment.id, ...context]));
      continue;
    }
    for await (const refund of stripe.refunds.list({ ...(intent ? { payment_intent: intent } : { charge }), limit: 100 })) {
      if (seen.has(refund.id) || !inPeriod(refund.created)) continue;
      seen.add(refund.id);
      // A raw cash refund is separate from the credit note's tax and net adjustments.
      console.log(csv(["cash_refund", dateText(refund.created), refund.id, ...context,
        null, null, null, refund.status === "succeeded" ? refund.amount : null,
        linkedRefunds.has(refund.id), refund.status]));
    }
  }
}
