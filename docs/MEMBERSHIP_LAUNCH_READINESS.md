# Membership email launch readiness

> **15 December 2026 update.** [Current launch model and implementation handover](MEMBERSHIP_LAUNCH_2026-12-15.md) supersede earlier pricing, activation, recurring availability and connection payment decisions below. Older contract terms remain historical records.


- [x] Collect one private account email at application. Keep separate email fields out of identity verification, browsing and contact and keep existing accounts accessible during the transition.
- [x] Keep billing email separate from the public profile and preserve public cancellation and withdrawal receipts.
- [ ] Boris verifies sender ownership, existing Zoho entitlement, the final legal text and the handling of consumers without an email address.
- [ ] Ezequiel configures the EU transactional email agent, DNS authentication, sender credential and authorised staging inbox. Check inbox receipt, headers, bounce handling and safe retries.
- [ ] Ezequiel verifies the test and live Stripe portal configuration, the `customer.updated` subscription, checkout email and consent capture, automatic invoice and refund delivery, and the payment-notice coverage. Confirm signed delivery of `invoice.payment_action_required` and follow the current [renewal and recovery staging checklist](FINAL_STAGING_SIGNOFF_2026-12-16.md#18-december-renewal-and-recovery-update). Keep Stripe notification switches unchanged until replacement coverage is verified.
- [ ] Counsel approves the complete contract information on a durable medium, date handling, the withdrawal and refund communications, and the public flows before live paid signup.
- [ ] Ezequiel applies the additive queue migration to the approved staging database, checks retry frequency and alerting, and validates privacy and retention for dispatch records. Reconcile ambiguous provider outcomes before any replay.
- [x] Run local synthetic application and identity regressions. Complete a Stripe sandbox Checkout, contract download, cancellation and confirmed refund. Verify the billing-email update with an isolated fixture and the test portal permissions.
- [ ] Observe a real portal email change and delivery of the expected documents to the authorised inbox, once per action, with the configured sender.
- [ ] Obtain live rollout approval. Preserve existing Stripe test-only guards until approved.

[Product and operations handover](TRANSACTIONAL_EMAIL.md)

See [account email, declarations and analytics review](ACCOUNT_EMAIL_ANALYTICS_REVIEW.md) for the updated account email decision, implementation and launch checks.
