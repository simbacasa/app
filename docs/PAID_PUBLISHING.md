# SimbaCasa paid publishing and monthly membership

> **15 December 2026 update.** [Current launch model and implementation handover](MEMBERSHIP_LAUNCH_2026-12-15.md) supersede earlier pricing, activation, recurring availability and connection payment decisions below. Older contract terms remain historical records.


Space Time UG operates SimbaCasa. Exact registered details and the English and
German draft terms are pending legal review.

## Community and publishing

Community approval and ID verification are free and separate from billing.
Publishing a home offer and publishing a search use the same server gate.
`MEMBERSHIP_LAUNCH_START` is a Berlin date; the end is 42 days later.
`MEMBERSHIP_LAUNCH_END` can specify that same end date explicitly. Existing
`CHARGING_STARTS` remains a compatibility fallback. Announce the approved start of paid
publishing to the community. The existing public date notice and Telegram
launch announcements still use the configured date.

Offers and searches remain visible and matchable while normally eligible,
regardless of cancellation, expiry, non-payment or the launch period ending.
New publication, intentional relisting, new availability, photographs and
substantial changes to an existing post require publishing entitlement after
launch. Confirmation, taking down a post, completion and deletion stay free.

The free correction path allows an existing published offer to lower existing
rates without adding or removing a rate. Searches can lower an existing budget
without changing its billing unit. Text corrections apply to an offer's
title, summary and description and a search's note. A small contiguous edit
is measured against the stored baseline (at most 24 characters and roughly
one fifth of the original text, with room for two characters on short text).
Repeated corrections cannot cumulatively rewrite the baseline. Location,
dates, photos, swap, occupancy, deposit and listing policy fields are substantial.
Address spelling corrections, inserting a missing description and removing a
rate are ambiguous and follow the paid edit path for now.

My Posts shows a check-in when confirmation is due. The daily job asks on
day 28, sends a reminder on day 30 and can pause the post on day 31. If the
first Telegram notice is delivered late, the member still gets three days
from delivery. Undelivered notices do not automatically pause listings.
Publishing, confirming, changing dates and recording a partial connection
restart the cycle. A system
confirmation pause keeps the publication record and any free launch entitlement.
After a system pause, an approved owner can restore the same still-relevant
post by explicitly confirming its current dates. Normal listing limits apply.
Intentional deactivation, moderation and expired dates are never restored
by confirmation.

A successful connection contribution is optional, with a way to dismiss it.
Members with current publishing entitlement are not invited to pay again.

## Subscription lifecycle

Monthly recurring Stripe Checkout uses one product, reusable prices and
explicit agreement. Verified Stripe events and a paid Stripe invoice activate publishing rights.
Existing one-time payment periods remain intact and need new consent for
renewal. Standard billing emails use English. Contract confirmations also include German copy.
The daily job sends 30- and 7-day reminders from the latest contribution.
An authorised publishing draft resumes in the same browser session after the
payment webhook activates publishing access. A transactional attempt ID
links retries to the original post and avoids duplicate distribution.

Failed-payment notices are sent when payment fails and after seven days.
The original renewal period anchors the 14-day publishing grace and the
30-day waiver. An unpaid invoice is voided before its test subscription is
terminated. If Stripe settles the invoice first, normal recovery applies.
Keep Stripe retries and cancellation settings consistent with this schedule.

For new subscriptions, ordinary cancellation stops automatic renewal at the
end of the current paid month. Members can reverse the cancellation before
expiry. Contribution changes keep the same billing date and use Stripe's
`proration_behavior: none`. The current paid amount comes from its invoice.
The selected new price is shown as the upcoming contribution until the next
invoice is paid. [Stripe subscription update reference](https://docs.stripe.com/api/subscriptions/update)

Historical annual agreements retain their original terms. Their cancellation
and proportional refund logic is kept, and their prices are never converted
to monthly automatically.

Valid statutory withdrawals are approved by an administrator against a paid
test contract, including exceptions to the normal 14-day period. Approval
stops recurring billing and requests a full refund of the applicable payment.
Only posts whose current publication record relies on that payment or its
associated grace period are deactivated. Historic posts with no reliable
provenance stay protected. Earlier completed payments and launch-protected
posts stay protected. Source history starts with this migration; no speculative
historical source backfill is performed.

Public cancellation and withdrawal declarations are independent and have a
downloadable receipt and email acknowledgement. Ordinary cancellations can be
scheduled automatically for a matching reference and email. Extraordinary
cancellation, requested alternate termination dates and unmatched references
require staff review. A matching test Checkout Session and billing email also
support one-time withdrawals.

## Test setup

Apply the ordered migrations through `0059_essential_billing_email.sql` with `scripts/migrate.mjs` to an isolated
database. Set `MEMBERSHIP_RENEWAL_TEST=1`, a test-only Stripe key,
`STRIPE_MEMBERSHIP_PRODUCT`, the test `STRIPE_WEBHOOK_SECRET` and
`BETTER_AUTH_URL`. Configure payment methods and receipts in Stripe's test
customer portal and point the test Checkout terms URL at the monthly draft on a publicly reachable development preview (`/terms#monthly-membership`). Keep the live Checkout Terms URL on the approved published terms.
Subscribe the webhook to `checkout.session.completed`,
`checkout.session.async_payment_succeeded`, `invoice.paid`,
`invoice.payment_failed`, `customer.subscription.updated` and
`customer.subscription.deleted` and `customer.updated`. The test key needs access to Checkout,
Prices, Subscriptions, Customers, Invoices, Invoice Payments, Refunds and Customer Portal.

Configure the approved sender and allowlisted inboxes as described in [Email collection and transactional delivery](TRANSACTIONAL_EMAIL.md). Use a test clock or
equivalent test fixtures for renewal including edge dates. Check the first
contractual term, final button wording, immediate-performance and withdrawal
information, refunds, receipt wording, unpaid waiver, outstanding-charge
handling and retention rules with counsel before production activation.

## Membership language

Membership pricing, settings, consent and terms are available in English
and German. Contract confirmations use the membership’s checkout language. Declaration acknowledgements and withdrawal outcomes use the declaration language. The broader marketplace language policy is unchanged.

## Stripe billing and invoices V1.0

- Stripe subscription invoices cover initial payments and renewals. New one-time test payments enable Checkout invoice creation. In the Stripe test dashboard, enable customer payment/invoice emails and verify which message is sent for each flow. The app sends a separate contract confirmation after the first paid invoice of the subscription and retains a private downloadable copy. Stripe handles routine payment documents.
- The private download endpoint serves only the signed-in owner's payment references and resolves the original PDF through Stripe. Cancellation, withdrawal and expiry do not remove this history. Historic one-time payments without a Stripe invoice require manual handling.
- Configure `MEMBERSHIP_BILLING_CONTACT` with the confirmed billing inbox. Handle personalised invoices and historic corrections manually. Full and proportional Stripe refunds with invoices attach a credit note to the existing refund, retaining the original invoice.
- Configure the exact registered name and address, tax number, VAT ID if applicable, registration status and approved rates/exemption wording in Stripe before production. Payment email settings, the billing portal customer details editor and Stripe role permissions also require configuration. `STRIPE_SIMPLIFIED_INVOICES=1` is opt-in only after tax confirmation that the applicable test checkout can omit a full address at €250 or below. Stripe may still collect what it requires. The threshold is based on the invoice total. Higher contributions remain available.
- Account deletion purges the app account and its linked payment history. It does not erase the merchant's separate Stripe invoice, refund and credit note records. Verify access-controlled exports and retention in the merchant's accounting system before launch, including the generally applicable eight-year invoice period, exceptions, and the legal basis and policy for retaining billing records.
- Ask the tax adviser to confirm domestic B2B structured e-invoicing and transitional provisions, cross-border VAT and invoice fields, and when a simplified invoice is allowed. A Stripe PDF is not itself a structured e-invoice. Keep live payments off pending approval.

## VAT and sandbox configuration

The sandbox working assumption is standard German VAT (19% for taxable domestic joining and membership). All contributions are gross. New recurring prices use a separate inclusive lookup key so older Stripe price objects and finalized invoices remain intact. Stripe Tax runs at checkout and on subsequent invoices of Stripe Tax-enabled subscriptions. Contribution updates use the same gross inclusive price family, without proration or a billing-date reset. Historical tax corrections use the original invoice line and a Stripe preview. If Stripe cannot reconcile the refunded gross amount, review the correction manually in Stripe and retain the original invoice and refund.

In the Space Time Studios UG Stripe **test** account, configure the German registration and business origin, the confirmed service tax code on the membership product, and the legal invoice identity and VAT ID from the register and BZSt notices. Use the same approved product classification in the legacy one-time path via `STRIPE_MEMBERSHIP_TAX_CODE`. Set the account's default pricing tax behavior to inclusive as well. Validate the existing sandbox webhook events, restrict the test key to necessary billing resources, enable invoice/payment emails where supported and configure payment details and invoice history in the customer portal. Use €5 and €10 test invoices as launch checks and reconcile their gross, net and VAT against Stripe.

`STRIPE_MEMBERSHIP_TAX_MODE` defaults to `stripe-tax`. `off` is available for explicitly tax-free technical previews and hides the VAT note. Keep paid checkout in test mode. Configuring the app does not change existing subscriptions. Before their next renewal, review test subscriptions created with older prices or disabled automatic tax in Stripe's migration workflow. Use equivalent gross inclusive prices, preserve billing anchors, disable proration, remove any manual rates that would conflict with Stripe Tax, and preview the next invoice before applying changes. Preserve historical invoices. An adviser must confirm cross-border service classification, customer-location and business treatment, and applicable invoice and structured e-invoice requirements before live collection.

## Germany launch and destination VAT preparation

Start with the German Stripe Tax registration and confirmed service classification. There is no OSS registration or automatic switch based on turnover. Stripe's saved billing address and tax calculation provide the tax location, not the posting city, Telegram profile or nationality. Tax mode retains required billing information until the adviser and Stripe sandbox tests establish that auto-collection supplies sufficient location evidence for smaller taxable payments. Export Stripe's historical tax transaction and invoice data, including jurisdiction, gross/net/tax, payment dates, customer evidence available to the merchant, refunds and credit notes. For future OSS, arrange controlled exports and compliant ten-year retention. Do not retain duplicate evidence in public member data.

For a separate destination-country **test** scenario, configure the sandbox's applicable test registrations first, then set `STRIPE_MEMBERSHIP_DESTINATION_APPROVAL` to an internal approval reference and `STRIPE_MEMBERSHIP_DESTINATION_FROM` to the approved ISO timestamp. The phase is recorded on new Checkout Sessions. Stripe registrations determine the applied tax treatment. No production activation is implemented.

For monitoring, reconcile quarterly and annual Stripe Tax and credit note exports against accounting and load the current and previous Berlin calendar years in `MEMBERSHIP_TURNOVER_REPORT`. This is a manually supplied JSON array, with each record containing `year`, reconciliation timestamp `asOf` (ISO UTC), and integer net euro cents in `domesticNetCents`, `euB2cRelevantNetCents`, `otherInternationalNetCents`, `b2bNetCents` and `externalRelevantNetCents`. Use null for unknown external turnover. The relevant total is the qualifying Stripe net turnover plus reported relevant turnover from the rest of the company. Have accounting confirm which supplies and corrections qualify. Set `MEMBERSHIP_TAX_REPORT_INBOX` and include it in the existing test email allowlist for daily warnings from the existing billing job. A warning starts at €8,000 and test destination checkout is held from €9,000 or when the snapshot is incomplete or over a day old.

The reporting snapshot is not a transaction ledger or a real-time threshold control. It does not stop provider-managed renewals or make Phase 1 a verified country-restricted checkout. Keep cross-border collection off until the sandbox verifies a safeguard before payment for initial checkouts and renewals, including changed addresses, simultaneous payments, and the threshold-crossing sale. Existing subscriptions need provider-side review before changing registrations. Domestic production payments are also still disabled in the application.

## Joining VAT and OSS verification · 16 December 2026

Joining and recurring membership use separate Stripe products and existing gross inclusive prices. Both taxable Checkout flows require a billing address, enable Automatic Tax and allow Stripe tax ID collection. Stripe supplies location evidence. Listing location is never used. Joining defaults to `STRIPE_COMMUNITY_JOINING_TAX_MODE=stripe-tax`; keep `off` for explicitly tax-free technical sandbox previews. An unpaid open joining Checkout created under an older tax configuration is replaced on retry. Completed sessions and existing subscriptions are preserved. Automatic Tax schedules do not carry manual default rates into their billing phases.

Stripe sandbox has a German business origin, a standard German test registration and an inclusive default using Stripe's General Services code as a **provisional sandbox scenario**. No product classification was set on either product, no OSS registration was created, and no existing subscription was edited. The hosted sandbox joining Checkout displayed €1.12 VAT included within €7.00 before payment. Stripe finalized unpaid joining invoices and calculated recurring invoice previews with these splits:

| Gross | Net | Included VAT |
| --- | --- | --- |
| €7.00 joining | €5.88 | €1.12 |
| €5.00 monthly | €4.20 | €0.80 |
| €30.00 annual | €25.21 | €4.79 |
| €12.00 custom monthly | €10.08 | €1.92 |
| €48.00 custom annual | €40.34 | €7.66 |

Stripe also finalized an unpaid €5 recurring invoice with €0.80 VAT on a new disposable German sandbox subscription. That QA subscription was cancelled without payment or proration. The export returned ten paid invoices, two credit notes and two cash refunds from the existing sandbox records. TypeScript, 505 unit tests and 114 local database integration tests passed.

German, French and UK test billing addresses all produced German 19% VAT under that sandbox configuration. This records Stripe's output for the provisional origin-tax scenario. The final joining classification, recurring treatment abroad, destination rates, and any non-EU registrations remain pending. The international destination scenario requires its own approved classification and registrations before it is used for payment.

### Accounting review export

Run the sandbox-only read export with a protected output file. Configure `STRIPE_SECRET_KEY` with the sandbox key, `STRIPE_MEMBERSHIP_PRODUCT` with the existing recurring product, and `STRIPE_COMMUNITY_JOINING_PRICE` with the existing one-time price.

```sh
umask 077
node --env-file=.env.staging scripts/membership-tax-export.mjs 2026-10-01 2027-01-01 > membership-vat-sandbox.csv
```

The date bounds are UTC and the end date is exclusive. The export supplies invoice references, billing country, tax-ID presence, joining or recurring payment type, and Stripe gross, net and tax in cents. Issued credit notes carry signed tax and net adjustments. Cash refunds are separate cash records so a linked credit note and refund do not reduce taxable revenue twice. The export also considers refunds and credit notes issued during the selected period for invoices from earlier periods. Missing billing evidence, mixed invoices, unsupported payment sources, and cash refunds without a linked credit note require accounting review. Reconcile this CSV against Stripe Tax reports, customer evidence and the ledger. The export flags cross-border EU rows for review and leaves eligibility decisions to accounting. Access and retention belong in the merchant's accounting environment.

Before enabling production, confirm the applicable classification separately for each product, the OSS registration and commencement date, non-EU treatment, and domestic invoice requirements. Configure only approved registrations and product tax codes. Reconcile potentially qualifying EU consumer sales, net of applicable corrections, with other qualifying activities of the same taxpayer for both the current and previous calendar year. The €10,000 test applies to qualifying transactions, with limited scope. See the [European Commission place-of-taxation guidance](https://taxation-customs.ec.europa.eu/taxation/vat/vat-directive/place-taxation_en). Stripe's [product tax code reference](https://docs.stripe.com/tax/tax-codes) describes the provisional General Services category. Keep live payments disabled until release approval.

## Monthly membership and Stripe accounting handover

New paid memberships start at €5 monthly. Happy Roar is €5, Mighty Roar is €10,
and Roar Your Way accepts a whole euro amount from €5. All amounts use the
same entitlements and one Stripe product, **SimbaCasa Monthly Membership**.

- In the Stripe sandbox, configure the active product under
  `STRIPE_MEMBERSHIP_PRODUCT`. The app checks its name and configured tax code.
  Set the existing German registration and billing/tax configuration in Stripe
  Tax. Confirm the standard 19% German VAT on an actual test invoice.
- Matching active EUR monthly prices are reused. The app searches by a
  deterministic lookup key (including `simbacasa_monthly_5` and
  `simbacasa_monthly_10` for the supplied standard prices), then by product and billing configuration before
  creating a price with the same idempotency key. Amounts are integer cents
  and prices are tax-inclusive. Keep subscription amount changes in SimbaCasa.
  The Stripe portal should be configured for billing details, payment methods,
  and receipts, with subscription switching disabled.
- Book every monthly contribution to the same membership revenue category.
  Use the Stripe product ID to classify Stripe accounting exports. Keep
  invoice IDs for reconciliation and account for refunds and credit notes
  against their original invoice. Use the actual invoice gross, net and tax
  fields. The application stores these figures as a membership invoice event
  when Stripe supplies the net amount. Do not recalculate closed invoices
  from the current contribution. The existing destination-tax and turnover
  controls stay in place.
- Migration `0047` records billing interval and validates the monthly range
  without rewriting historical payments. Migration `0048` adds owner-scoped
  publication attempt records. Draft content stays in the initiating browser
  session. The duplicate-prevention record stores the owner, attempt, post type
  and resulting ID.
- Before launch, run an actual Stripe sandbox Checkout and test clock with €5,
  €10 and a custom amount. Verify invoice gross/net/VAT, cancellation before
  renewal, a revised contribution, failed-payment recovery, withdrawal credit
  notes and return to a publishing draft. Obtain sign-off on the bilingual
  terms, withdrawal, cancellation wording and account mapping.
- Successful connections currently offer voluntary membership to eligible
  free members. The new specification also describes an activation trigger.
  The existing voluntary rules remain in place. Confirm whether a required
  activation prompt is intended before changing that flow.

### Development verification

- 360 unit tests and 88 PostgreSQL integration tests passed. The integration
  suite uses mocked Stripe responses and covers the €5 subscription, reuse of
  a €10 price, a €12 change, invoice gross/net/VAT, renewal, cancellation,
  refund and credit note records, concurrent checkout retries, and duplicate
  webhook and publication handling.
- Reviewed English desktop and German mobile against the isolated browser
  preview. The viewport checks covered 320px, 390px and 1440px. Verified that
  a decimal contribution shows an error while a whole-euro contribution does
  not. See the accompanying desktop and mobile captures.
- The development workspace had no Stripe sandbox key, product or webhook
  secret. Hosted Checkout, actual test-clock renewal, final invoice PDF and
  merchant export reconciliation remain open. No live Stripe configuration
  was edited.
