# SimbaCasa paid publishing and monthly membership

> **15 December 2026 update.** [Current launch model and implementation handover](MEMBERSHIP_LAUNCH_2026-12-15.md) supersede earlier pricing, activation, recurring availability and connection payment decisions below. Older contract terms remain historical records.


Space Time UG operates SimbaCasa. Exact registered details and the English and
German draft terms are pending legal review.

## Community and publishing

Community approval and ID verification are free and separate from billing.
Publishing a home offer and publishing a search use the same server gate.
`CHARGING_STARTS` (YYYY-MM-DD, Berlin) is the one launch setting: joining and
publishing are free before that day and paid from it. With no date, nothing is
free. Announce the approved start of paid
publishing to the community. The existing public date notice and Telegram
launch announcements still use the configured date.

Eligible protected launch posts remain visible and editable without a paid
membership while they stay the same post. A new city, a later end date or
removing the end date needs a membership. A new publication or deliberate relisting after launch needs a
current publishing entitlement. Existing paid posts remain visible and editable
during the seven-day listing grace period. Small corrections, taking down a
post, completion and deletion remain available under the existing rules.

There is no recurring availability confirmation cycle at launch. The existing
manual confirmation and recovery tools are retained. Intentional deactivation,
moderation and expired dates are never automatically restored by payment.

No payment is required after a successful connection. Voluntary prompts follow
the existing controls and do not change the member’s access.

## Subscription lifecycle

New publishing memberships use annual Stripe Checkout with explicit consent.
A confirmed paid Stripe invoice activates or renews publishing access. Existing
monthly subscriptions and one-time paid periods retain their current terms.
Drafts resume in the initiating browser after the webhook confirms payment.
An owner-scoped attempt ID deduplicates publication and announcements.

The paid period end anchors a fixed seven-day listing visibility grace. Payment
retries do not extend it. Billing continues its existing separate retry and
unpaid invoice waiver schedule. Successful payment can restore eligible posts
without a new-publication announcement.

Cancellation stops future renewal at the end of the current paid period.
Contribution changes take effect at the next renewal without an immediate
prorated charge. Renewal reminders use the scheduled amount where applicable.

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

## The payments switch

`MEMBERSHIP_PAYMENTS` is the only switch (Ezequiel, 23 Dec 2026). Changing it takes a redeploy.

| Value | Where | Effect |
| --- | --- | --- |
| `off` or unset | Anywhere | Nothing can be bought, changed or refunded. |
| `sandbox` | Local, staging, production | Stripe test mode: `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `STRIPE_MEMBERSHIP_PRODUCT`, `STRIPE_COMMUNITY_JOINING_PRICE`. |
| `live` | Production only | Real money: the same four names starting with `STRIPE_LIVE_`, for example `STRIPE_LIVE_SECRET_KEY`. |

Keep both sets in production so the switch is one value. Each mode needs its own webhook endpoint in Stripe, both pointing at `/api/stripe-webhook`. `COMMUNITY_JOINING_TEST` is no longer used.

Before going from `sandbox` to `live`, remove the memberships bought in test mode from the production database. Otherwise those members keep free access and can't buy a real membership, because their test subscription doesn't exist in live mode.

## Test setup

Apply the ordered migrations through `0059_essential_billing_email.sql` with `scripts/migrate.mjs` to an isolated
database. Set `MEMBERSHIP_PAYMENTS=sandbox`, a test-only Stripe key,
`STRIPE_MEMBERSHIP_PRODUCT`, the test `STRIPE_WEBHOOK_SECRET` and
`BETTER_AUTH_URL`. Configure payment methods and receipts in Stripe's test
customer portal and point the test Checkout terms URL at the monthly draft on a publicly reachable development preview (`/terms#monthly-membership`). Keep the live Checkout Terms URL on the approved published terms.
Subscribe the webhook to `checkout.session.completed`,
`checkout.session.async_payment_succeeded`, `invoice.paid`,
`invoice.payment_failed`, `customer.subscription.updated` and
`customer.subscription.deleted`, `customer.updated`, `charge.dispute.created` and
`charge.dispute.funds_withdrawn`. The test key needs access to Checkout,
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
- Configure `MEMBERSHIP_BILLING_CONTACT` with the confirmed billing inbox. Handle personalised invoices and historic corrections manually. Full and proportional Stripe refunds with invoices attach a credit note to the existing refund, retaining the original invoice. Stripe's own credit note email is switched off per credit note once the refund has succeeded. The SimbaCasa refund email carries the PDF instead.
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

## Annual-only membership and Stripe sandbox handover

New publishing memberships renew yearly. Happy Roar is €20, Mighty Roar is
€30, and Supporter Roar accepts whole euros from €30. All amounts
include applicable VAT and provide the same publishing access. The €5 joining
contribution and six-week free launch remain separate, with no automatic
conversion. Existing subscriptions retain their agreed prices and intervals.

Use the existing test-mode SimbaCasa Membership product and Automatic Tax.
The application reuses compatible inclusive EUR prices, checking
`simbacasa_annual_20` and `simbacasa_annual_30` before using its deterministic
price lookup. It creates a matching test price on demand when needed. Leave
monthly prices and subscriptions active for existing customers. Configure the
sandbox customer portal for payment details and receipts, with subscription
switching disabled. Before release, expire any remaining open old monthly
Checkout sessions. Already completed sessions must still reconcile.

Run hosted sandbox checkouts at €20, €30 and a custom amount. Confirm the
invoice, scheduled contribution changes, yearly test-clock renewal, failed
payment and recovery, cancellation and withdrawal. Confirm the one-time €5
joining checkout and the free-launch exemption separately.

HQ Membership shows checkout choices, first paid invoices, renewals,
cancellations and the average paid annual contribution. Custom amounts are
stored on the existing restricted billing events. Consent-based web analytics
receives only option names, without billing amounts or identifiers. Review the
billing event cohorts after three and six months for paid conversion.

### Launch protection, expiry and hardship

An eligible invitation application submitted before the Berlin launch cutoff
keeps its joining waiver even if approval comes later. Activation stays separate
from annual publishing membership. Free launch publications retain entitlement
per post, while new post IDs after the window require current publishing access.
There is no automatic conversion, successful-rental charge or recurring
availability confirmation at launch.

Visibility checks use the end of the last paid entitlement plus exactly 168
hours. The daily reconciliation records the hidden status and keeps the owner’s
post data. Billing retries have their own schedule and do not move the
visibility cutoff. Renewal restores only eligible membership-paused posts,
within the usual active post limits, without announcing a new publication.
Moderation-hidden, fulfilled and expired posts are excluded. The expiry,
day-four grace reminder and hidden notices are deduplicated per paid period and
channel. Grace and hidden warnings require affected posts.

Hardship contact uses a signed-in request with no free text or uploads. The
owner-only HQ membership queue shows the member and request time. Marking
contact made does not grant publishing access or affect billing. HQ should agree on a restricted evidence channel before requesting proof, accept
redacted copies and keep only what is needed. Eligibility, amounts, duration,
retention and renewal rules require separate approval before implementing an
evidence intake or entitlement workflow.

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


### Joining contribution sandbox

Use the existing one-time, tax-inclusive €5 EUR sandbox price
`price_1UnfdKK9W380OhRQoDvRREw9` as `STRIPE_COMMUNITY_JOINING_PRICE`. It
follows the payments switch above. Confirm both
launch flags and the exact six-week window before testing launch eligibility.
Completed applications submitted within that window can recover a missing
waiver from their original submission date. Previously recorded sandbox
payments remain attached to their original checkout.
