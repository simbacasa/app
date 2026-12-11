# SimbaCasa paid publishing V0.4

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

Annual recurring Stripe Checkout uses one product, reusable prices and
explicit agreement. A signed paid invoice activates publishing rights.
Existing one-time payment periods remain intact and need new consent for
renewal. Standard billing emails use English. Contract confirmations also include German copy.
The daily job sends 30- and 7-day reminders from the latest contribution.
Existing publishing drafts return in the same browser session after checkout.

Failed-payment notices are sent when payment fails and after seven days.
The original renewal period anchors the 14-day publishing grace and the
30-day waiver. An unpaid invoice is voided before its test subscription is
terminated. If Stripe settles the invoice first, normal recovery applies.
Keep Stripe retries and cancellation settings consistent with this schedule.

Ordinary cancellation during the first year can be made through the day
before renewal and takes effect at the end of that term. After that, the
contract continues indefinitely, billed annually, with one calendar month's
notice. The unused portion of the actual invoice is calculated using Berlin
calendar days and rounded to the nearest cent. The Stripe cancellation
webhook reconciles the refund. A cancellation whose effective date crosses
the next billing date can still generate an invoice before a proportional
refund. Avoiding that advance charge is a remaining Stripe integration item.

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

Apply migrations `0031` and `0032` with `scripts/migrate.mjs` to an isolated
database. Set `MEMBERSHIP_RENEWAL_TEST=1`, a test-only Stripe key,
`STRIPE_MEMBERSHIP_PRODUCT`, the test `STRIPE_WEBHOOK_SECRET` and
`BETTER_AUTH_URL`. Configure payment methods and receipts in Stripe's test
customer portal and point the test Checkout terms URL at the draft terms.
Subscribe the webhook to `checkout.session.completed`,
`checkout.session.async_payment_succeeded`, `invoice.paid`,
`invoice.payment_failed`, `customer.subscription.updated` and
`customer.subscription.deleted`. The test key needs access to Checkout,
Prices, Subscriptions, Invoices, Invoice Payments, Refunds and Customer Portal.

Set `RESEND_API_KEY`, `MEMBERSHIP_EMAIL_FROM` and
`MEMBERSHIP_TEST_EMAILS` for approved test inboxes. Use a test clock or
equivalent test fixtures for renewal including edge dates. Check the first
contractual term, final button wording, immediate-performance and withdrawal
information, refunds, receipt wording, unpaid waiver, outstanding-charge
handling and retention rules with counsel before production activation.

## Launch language

V1.0 membership, checkout and account management use the English-only
interface. Standard billing messages are English. Preserve the existing
English and German legal wording and disclosures for terms, privacy, imprint,
withdrawal, payment, renewal and cancellation, and any legally required
contract confirmations. Link to the German legal information where relevant.
Keep locale-aware formatting and existing localisation infrastructure.
Full German interface localisation is a dedicated post-launch task.
See the [V1.0 language decision](DECISIONS.md#platform-language-for-v10).

Member text remains in the language supplied. AI-assisted listing drafts keep the source language, using the description as the signal for mixed input. Structured matching compares locations, dates, party size and budget across languages. It does not translate listings or infer equivalent free-text keywords across languages.

Before production, review both versions of the legal text, operator details, payment data and retention disclosures, the statutory withdrawal/cancellation flows and contractual confirmation delivery.

## Stripe billing and invoices V1.0

- Stripe subscription invoices cover initial payments and renewals. New one-time test payments enable Checkout invoice creation. In the Stripe test dashboard, enable customer payment/invoice emails and verify which message is sent for each flow. The application also sends its distinct recurring contract confirmation once per invoice when test email is configured.
- The private download endpoint serves only the signed-in owner's payment references and resolves the original PDF through Stripe. Cancellation, withdrawal and expiry do not remove this history. Historic one-time payments without a Stripe invoice require manual handling.
- Configure `MEMBERSHIP_BILLING_CONTACT` with the confirmed billing inbox. Handle personalised invoices and historic corrections manually. Full and proportional Stripe refunds with invoices attach a credit note to the existing refund, retaining the original invoice.
- Configure the exact registered name and address, tax number, VAT ID if applicable, registration status and approved rates/exemption wording in Stripe before production. Payment email settings, the billing portal customer details editor and Stripe role permissions also require configuration. `STRIPE_SIMPLIFIED_INVOICES=1` is opt-in only after tax confirmation that the applicable test checkout can omit a full address at €250 or below. Stripe may still collect what it requires. The threshold is based on the total annual price. Higher contributions remain available.
- Account deletion purges the app account and its linked payment history. It does not erase the merchant's separate Stripe invoice, refund and credit note records. Verify access-controlled exports and retention in the merchant's accounting system before launch, including the generally applicable eight-year invoice period, exceptions, and the legal basis and policy for retaining billing records.
- Ask the tax adviser to confirm domestic B2B structured e-invoicing and transitional provisions, cross-border VAT and invoice fields, and when a simplified invoice is allowed. A Stripe PDF is not itself a structured e-invoice. Keep live payments off pending approval.

## VAT and sandbox configuration

The confirmed domestic treatment is standard German VAT (19% for taxable domestic membership). All contributions are gross. New recurring prices use a separate inclusive lookup key so older Stripe price objects and finalized invoices remain intact. Stripe Tax runs at checkout and on subsequent invoices of Stripe Tax-enabled subscriptions. Contribution updates use the same gross inclusive price family, without proration or a billing-date reset. Historical tax corrections use the original invoice line and a Stripe preview. If Stripe cannot reconcile the refunded gross amount, review the correction manually in Stripe and retain the original invoice and refund.

In the Space Time Studios UG Stripe **test** account, configure the German registration and business origin, the confirmed service tax code on the membership product, and the legal invoice identity and VAT ID from the register and BZSt notices. Use the same approved product classification in the legacy one-time path via `STRIPE_MEMBERSHIP_TAX_CODE`. Set the account's default pricing tax behavior to inclusive as well. Validate the existing sandbox webhook events, restrict the test key to necessary billing resources, enable invoice/payment emails where supported and configure payment details and invoice history in the customer portal. Verify the €25 invoice shows €21.01 net and €3.99 VAT.

`STRIPE_MEMBERSHIP_TAX_MODE` defaults to `stripe-tax`. `off` is available for explicitly tax-free technical previews and hides the VAT note. Keep paid checkout in test mode. Configuring the app does not change existing subscriptions. Before their next renewal, review test subscriptions created with older prices or disabled automatic tax in Stripe's migration workflow. Use equivalent gross inclusive prices, preserve billing anchors, disable proration, remove any manual rates that would conflict with Stripe Tax, and preview the next invoice before applying changes. Preserve historical invoices. An adviser must confirm cross-border service classification, customer-location and business treatment, and applicable invoice and structured e-invoice requirements before live collection.

## Germany launch and destination VAT preparation

Start with the German Stripe Tax registration and confirmed service classification. There is no OSS registration or automatic switch based on turnover. Stripe's saved billing address and tax calculation provide the tax location, not the posting city, Telegram profile or nationality. Tax mode retains required billing information until the adviser and Stripe sandbox tests establish that auto-collection supplies sufficient location evidence for smaller taxable payments. Export Stripe's historical tax transaction and invoice data, including jurisdiction, gross/net/tax, payment dates, customer evidence available to the merchant, refunds and credit notes. For future OSS, arrange controlled exports and compliant ten-year retention. Do not retain duplicate evidence in public member data.

For a separate destination-country **test** scenario, configure the sandbox's applicable test registrations first, then set `STRIPE_MEMBERSHIP_DESTINATION_APPROVAL` to an internal approval reference and `STRIPE_MEMBERSHIP_DESTINATION_FROM` to the approved ISO timestamp. The phase is recorded on new Checkout Sessions. Stripe registrations determine the applied tax treatment. No production activation is implemented.

For monitoring, reconcile quarterly and annual Stripe Tax and credit note exports against accounting and load the current and previous Berlin calendar years in `MEMBERSHIP_TURNOVER_REPORT`. This is a manually supplied JSON array, with each record containing `year`, reconciliation timestamp `asOf` (ISO UTC), and integer net euro cents in `domesticNetCents`, `euB2cRelevantNetCents`, `otherInternationalNetCents`, `b2bNetCents` and `externalRelevantNetCents`. Use null for unknown external turnover. The relevant total is the qualifying Stripe net turnover plus reported relevant turnover from the rest of the company. Have accounting confirm which supplies and corrections qualify. Set `MEMBERSHIP_TAX_REPORT_INBOX` and include it in the existing test email allowlist for daily warnings from the existing billing job. A warning starts at €8,000 and test destination checkout is held from €9,000 or when the snapshot is incomplete or over a day old.

The reporting snapshot is not a transaction ledger or a real-time threshold control. It does not stop provider-managed renewals or make Phase 1 a verified country-restricted checkout. Keep cross-border collection off until the sandbox verifies a safeguard before payment for initial checkouts and renewals, including changed addresses, simultaneous payments, and the threshold-crossing sale. Existing subscriptions need provider-side review before changing registrations. Domestic production payments are also still disabled in the application.
