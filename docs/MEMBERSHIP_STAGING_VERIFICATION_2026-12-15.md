# Membership staging verification

> For current readiness, test counts and next steps, use the [joint membership and Telegram handover](MEMBERSHIP_TELEGRAM_JOINT_HANDOVER.md). The detailed notes below retain the original verification history.

15 December 2026 · `feature/automatic-membership-renewal`

**Ready for local review. Staging sign-off is pending.** Verification used fictional members, a disposable PostgreSQL 16.16 database with PostGIS and Stripe sandbox mode. The sandbox catalogue now contains the approved €7 joining and €30 annual prices. The approved €5 monthly price was reused. No live Stripe setting, production database or deployment was changed.

TypeScript, 465 unit tests and the complete 106-test standard database suite passed on PostgreSQL 16.16 and PostGIS 3.4.6.

## Current handover

The approved membership product and local implementation are feature-complete. The release is pending external integration testing and staging sign-off. Keep the existing subscription, approval, activation and publishing logic as the baseline for those checks.

| Area | Handover |
| --- | --- |
| Local verification | TypeScript, 465 unit tests and 108 database tests on PostgreSQL 16.16 with PostGIS 3.4.6 passed in the last verification run. |
| Sandbox catalogue | The existing recurring product is **SimbaCasa Membership**. The rename preserved the product ID and the four existing price IDs. The approved standard contributions are €5 monthly and €30 annually. Higher whole-euro contributions use the existing interval-specific price lookup and reuse. The €7 joining price is one-time and separate. |
| Stripe configuration | Use the existing sandbox flags and set `STRIPE_MEMBERSHIP_PRODUCT`, `STRIPE_COMMUNITY_JOINING_PRICE`, a test-only Stripe key and the signing secret for the local or staging webhook endpoint. Keep provider IDs and secrets in the appropriate environment configuration. |
| External verification | Resume signed webhook delivery and test-clock coverage before staging sign-off. Verify Telegram and transactional email delivery with authorized test recipients. The local GA payload and HQ aggregate checks passed. Canonical analytics delivery and authorized HQ review remain open. |
| Legal and production | Confirm joining withdrawal and refund handling, receipts, VAT, statutory wording and retention. Confirm production dates, timezone, verified prices and signing secrets, scheduled operations, delivery configuration and restricted access. See the release gates below. |

## What was verified

| Scenario | Evidence |
| --- | --- |
| Approval-first joining | An unapproved applicant was refused. Actual identity review recorded approval for the fictional applicant. The €7 hosted checkout reused its session on retry. Stripe’s signed test event recorded payment and activated the profile. A subsequent joining request was refused. No recurring membership was created by the joining purchase. |
| Approved recurring amounts | Hosted Stripe sandbox purchases for €5/month, €30/year and a €12/month custom contribution produced the correct active interval, amount and one paid publishing period each. |
| Payment failure and retry | The monthly checkout displayed the documented test-card decline. Retrying with a successful test card recorded one paid publishing period. Renewal failure and subsequent recovery were exercised with Stripe fixtures in the PostgreSQL suite. |
| Cancellation, reactivation and interval change | On a synthetic annual subscription, Stripe accepted a switch to monthly at renewal, cancellation, reactivation and rescheduling in the same billing period. The current €30 annual membership and scheduled €5 monthly contribution appeared together in the German membership view. The scheduled phase change has yet to run on a provider test clock. |
| Launch cutoff and protection | Database tests submit just before and exactly at midnight in Berlin, with approval after the cutoff. The waiver survives delayed approval only for the eligible submission. A protected launch post remains live and editable after launch. |
| Listing visibility grace | Database tests cover the seven-day window, hiding a known paid post after the deadline, restoring it after a new paid period and leaving a manually archived post alone. Expiry notifications and Telegram post retry and deduplication are covered with a simulated Bot API. |
| Additional information | The HQ action records the request and separates its applicant-facing question from the staff audit reason. Approval is blocked while a reply is outstanding. The applicant can reply in their own session, and the same record returns to review. Tests cover attempts to reply as a different user, duplicate requests and duplicate replies. A German mobile reply was submitted through the browser and appeared in the local staff queue. A second request was created from the local staff interface to leave an open example for review. |
| Language and layouts | Rendered browser captures show English desktop and German mobile activation, German mobile annual selection and the follow-up form, and German desktop annual membership with the scheduled switch. No visual system changes were introduced. |

## Analytics and privacy

Browser events use the existing consent gate and transmit fixed event names without URLs, form input, monetary amounts or account identifiers. The added events cover joining checkout intent, successful publishing and the member’s successful reactivation or interval scheduling action. Publishing events only fire when the server confirms the post was newly created. The HQ launch report counts approval, verification, activation and payment outcomes using internal records. These aggregates are not sent to Google Analytics. The existing HQ connections report remains the source for monthly successful connections. A network inspection of the new event types on the approved canonical environment is still needed before promoting them.

## Telegram communication dependency

| Trigger | Existing handler or durable state | Review needed |
| --- | --- | --- |
| Application submitted or currently under review | Application submission and existing Telegram onboarding handlers | Confirm exact EN/DE wording and locale source. |
| HQ requests additional information or receives a reply | Follow-up request and reply timestamps on the application | Attach the approved notification text and destination. Keep the question and reply inside SimbaCasa. |
| Verified approval awaiting payment | `onIdChecked`, with a deduplicated joining notice and activation link | Confirm approved copy and delivery checks. |
| Paid or waived activation | `onCommunityActivated` or the waiver approval path, with a deduplicated welcome | Confirm approved copy and delivery checks. |
| Known expiry, lapse, grace reminder and hidden listings | `sendMemberNotices`, with a separate deduplication key per notice | Confirm timing and EN/DE copy. |
| Successful connection | Existing connection confirmation | Preserve the absence of payment prompts. |

Use an isolated Telegram group and an authorized recipient after the message specification is supplied. The local browser preview does not use a Telegram bot token.

Before changing notifications, compare the approved English and German wording, recipients and timing with the existing hooks. Identity approval, joining payment, membership payment and listing creation are distinct outcomes. The approval flow uses `onIdChecked`; confirmed joining payment calls `onCommunityActivated` after the signed webhook. Recurring billing reconciles separately. A queued publishing draft may later create a listing. Listing creation and its retry token must determine successful publication. Telegram group delivery and matching are separate side effects from direct member confirmations.

For any combined membership and publication confirmation, the specification must say which message to send when payment succeeds but publication is still pending or fails. Check the existing `bot_notices` delivery claims and publication idempotency before wiring either trigger. Inventory existing approval, welcome, billing, expiry and publication messages before removing any superseded direct messages. Contractual email, Telegram group distribution and existing eligibility checks are separate dependencies.

## HQ analytics dependency

The existing HQ view reads internal aggregate records from approvals, activation, recurring billing and listing visibility. The public analytics event allowlist is consent-gated and sends no member fields. The separate HQ analytics implementation needs agreed metric definitions and time windows, treatment of late and duplicate events, authorized staff access, and reconciliation with verified provider and publication records. Validate counts on isolated fixtures before staging verification. Production HQ access and canonical GA verification remain outstanding.

## Run and review locally

- [Local test sign-in](http://127.0.0.1:4021/sign-in). Cleo has the annual test subscription and scheduled monthly change. Anna has the standard monthly test subscription. Ben has the custom monthly test subscription. Finn has an open follow-up request for review. The previous synthetic reply was verified before the second request.
- [German paid membership](http://127.0.0.1:4021/profile/membership?lang=de) and [English paid membership](http://127.0.0.1:4021/profile/membership?lang=en) use the signed-in test member.
- Use isolated Stripe test credentials, the configured recurring product, the €7 test price in `STRIPE_COMMUNITY_JOINING_PRICE` and the local webhook relay signing secret. Forward `checkout.session.completed`, `checkout.session.async_payment_succeeded`, `invoice.paid`, `invoice.payment_failed`, `customer.subscription.updated` and `customer.subscription.deleted` to `/api/stripe-webhook`. The app uses the configured local origin for form submissions.
- Apply migrations through `0062_application_followup.sql` before using the updated app. The migration adds four nullable application fields and does not backfill or overwrite existing records. In a rollback, retain the fields and recorded replies.
- The recurring sandbox product is now named “SimbaCasa Membership.” The update preserved the product ID and the four price IDs that existed immediately before the rename. Both new clock-backed Checkout pages rendered the new name. The later €48 annual verification added only a custom sandbox price through the existing contribution flow.

## Outstanding release gates

1. Advance a Stripe test clock through an actual recurring invoice failure and recovery, annual renewal and the applicable scheduled phase change. The database tests use provider fixtures for these timing cases. Verify a complete Telegram and email delivery run in isolated environments.
2. Review receipts and declarations end to end with authorized delivery before sign-off. Resolve the one-time joining contribution’s withdrawal, refund, tax and durable confirmation requirements. Confirm the recurring terms, statutory wording, follow-up answer retention and identity evidence handling with the legal reviewer.
3. Approve the separate Telegram copy. Review GA4 with the final consent copy and verify canonical-site settings using the approved release flow. Confirm historic member classification and listing exceptions using an authorized non-production snapshot.
4. Production remains pending explicit approval. The sandbox flags and test credentials cannot enable live payments.

See [Stripe’s sandbox testing documentation](https://docs.stripe.com/testing) and [Postgres.app downloads](https://postgresapp.com/downloads.html).


## Stripe clock verification follow-up, 15 December 2026

**Staging sign-off remains pending.** No production deployment, merge or live Stripe changes were made. TypeScript, 465 unit tests and the strengthened 108-test PostgreSQL/PostGIS suite passed.

| Verification | Result |
| --- | --- |
| Sandbox recurring product rename | Passed. The product was updated in place. The existing four prices kept their IDs, and the checkout continued to use the same product. No existing subscription was changed as part of the rename. |
| Monthly and custom annual checkout on test clocks | Created separate sandbox clocks and attached their fictional customers before running the existing Checkout creation logic. The monthly Checkout showed €5 and the annual Checkout showed €48 with an annual interval. The test-card checkouts returned to SimbaCasa. A subsequent provider read confirmed the monthly Checkout was paid and linked to its clock. Local billing did not record an initial signed event for either clock-backed session before the network interruption. |
| Monthly and annual renewals, failed renewal retry and recovery | Unverified with real test clocks. The Stripe API and dashboard became unreachable from this environment during initial reconciliation. The app’s failed-renewal and paid-recovery logic remains covered on standard PostgreSQL with Stripe fixtures. |
| Scheduled monthly-to-annual and annual-to-monthly execution | The database tests apply matching provider phase and invoice fixtures in both directions. They verify the new contribution and interval, clearing the scheduled change and deduplicating repeated paid events. Actual provider phase execution remains unverified. |
| Expiry, seven-day grace, hiding and restoration | Standard PostgreSQL coverage now asserts the final millisecond before the deadline and the exact expiry of grace for offers and searches. It also verifies eligible restoration, idempotent reruns and preserved visibility for protected launch posts. Clock-driven subscription expiry through listing restoration remains unverified. |

### Resume the two existing sandbox fixtures

Begin by checking connectivity and retrieving the existing sandbox records read-only. Reconnect the local webhook relay and verify a valid signed event reaches the handler and the matching database record. If a valid provider event was missed, use the existing billing reconciliation path before advancing a clock. Leave Checkout and subscription rules unchanged.

The test-clock checkouts are recorded under the fictional preview users Gil (€5 monthly) and Dara (€48 annual). Reconcile their initial invoices before advancing either clock. The local runners are in the disposable preview directory, including `stage-clock-fixture.ts` and `stage-clock-run.ts`. Fixture references are stored separately and contain no API credentials. The failed API calls timed out before either runner verified an advance. Start with read-only verification of the currently mapped Checkout Session, Stripe subscription, payment status and local entitlement. Reuse these fixtures or deliberately create replacements in a disposable database. Do not copy any fixture IDs or keys into production configuration.

- For the monthly fixture, attach Stripe’s renewal-decline test payment method after the initial paid invoice. Advance past the renewal and invoice finalization. Verify a failed event, absence of new paid publishing rights, a declined retry and recovery on the same invoice with the successful test card. Then schedule monthly-to-annual and advance through the next renewal.
- For the annual fixture, advance through the €48 renewal, then schedule annual-to-monthly and advance through its effective date. Verify the charged invoice and stored interval after each clock advance.
- Use application time aligned with the simulated Stripe clock to run the listing visibility reconciliation. Acknowledge the failure, advance through the seven-day cutoff, then pay the outstanding invoice and confirm eligible restoration. Include an intentionally archived post and a protected launch post. Separately verify ordinary cancellation reaching the paid period end.

### Canonical analytics and HQ review

The canonical public homepage returned HTTP 200 without a Google tag in its initial HTML. The canonical analytics-frame route returned HTTP 404. Treat the new events as unverified on the canonical deployment. The 404 is consistent with the production analytics gate being disabled or the route not being deployed. It does not identify which condition applies. No consent was changed and no analytics event was deliberately sent to the canonical property.

The local frame audit accepted exactly 12 allowlisted event names, rejected an untrusted origin and unknown event name, and stripped arbitrary properties, private URLs and referrers. The local HQ query returned nine aggregate counts and no member data. HQ reporting remains internal and is excluded from GA. After the approved release, check the exact canonical host and public GA measurement configuration, inspect consent and withdrawal in browser network traces, and validate HQ counts with a permitted staff account. No production HQ account or member data was accessed for this review.

### Telegram integration readiness

Use the trigger map above when the separate copy and timing specification is available. Preserve the existing deduplication keys, validated destination links and distinct branches for approval, joining payment, waiver and activation. Keep applicant replies and identity information inside SimbaCasa. Verify EN and DE language selection, duplicate webhook or cron delivery, retries and blocked DMs in the isolated group. The message text, recipient configuration and actual delivery remain pending.

### Remaining legal, accounting and production configuration

- **Legal:** Confirm withdrawal and refund handling for the one-time joining contribution, receipt wording and durable delivery, applicable renewal and cancellation disclosures, and retention of follow-up and identity information.
- **Accounting:** Confirm VAT and invoice treatment for the joining contribution and recurring membership, Stripe Tax settings and applicable registrations. Reconcile invoices, payments, credit notes and refunds separately for joining and recurring billing. Confirm invoice numbering, seller details and the VAT breakdown with the accountant.
- **Production configuration:** Set approved launch dates and the applicable timezone, configure verified production-only Stripe prices and webhook signing, and review the job schedule and visibility restoration at production scale. Configure the approved email and Telegram integrations, then test authorized delivery. Verify GA4 and HQ access on the approved canonical environment. Current payment gates intentionally accept test credentials only. Enabling live payments requires a separate approved release.

## 16 December staging verification

The updated [membership specification](https://docs.google.com/document/d/1I_8hLDYIr014DLg_xRC3iaPTcPZ8eaDfai8RkbkUMo4/edit) removes the actionable Explore entry before verified activation. The homepage Find a home control now goes to NoticeGlobe for restricted viewers. Signed-in applicants have a separate application link. Existing server guards for Explore, full details and contact remain in effect. The preview pool is shared between offers and searches, capped at ten per location, with at most one photo per offer for signed-in applicants. The signed-out preview policy remains open in the specification. NoticeGlobe cards still omit contact actions for activated members under the latest approved UI direction. Contact remains available in Explore and full details.

| Area | Evidence and status |
| --- | --- |
| Local database | Applied migrations 0000 through 0064 to a new loopback-only PostgreSQL 19/PostGIS 3.7 database. All 499 unit tests and 114 database tests passed. The database suite covers concurrent one-offer-per-city enforcement, expiry and eligible restoration at the exact seven-day deadline, protected free-launch posts, activation/waiver and immediate identity evidence cleanup with retry on failure. |
| TypeScript | The typecheck passed. It regenerates canonical Next.js route validators, then performs a full source and generated-route check. Its dedicated config excludes the duplicate development cache, which contained a reference to a deleted route. |
| Joining | The sandbox contains the active €7 tax-inclusive one-time price. A signed local replay of a paid Sandbox Checkout with a synthetic applicant activated the account, rejected an invalid signature and yielded no recurring publishing entitlement on replay. The actual Stripe event still showed a pending webhook delivery. |
| Recurring Stripe | Paid sandbox Checkout events were present for €5/month, €30/year, €12/month and €48/year. Existing clocks and events show paid cycle invoices, failures tied to invoices now paid, both billing-interval transitions, cancellation and three cancellation reversals. Signed copies of an actual monthly cycle invoice and an invoice following a switch to annual each produced one publishing period after two deliveries to the local webhook handler. This included repair of the historical event already recorded without its entitlement. The isolated handler run disabled outbound callbacks. Stripe-to-staging delivery was not tested. |
| Telegram and stickers | Local tests cover approved notification logic, order, deduplication and sticker failure isolation. Physical delivery, buttons, animation and transparency still need an isolated bot and test recipients. |
| Transactional email | Local tests cover outbox claims, permitted recipients and retry classification. The available provider credential was unused because a dedicated staging inbox and allowlist were unavailable. |

### Launch-readiness checklist

1. **Ezequiel — isolate Stripe delivery.** Configure sandbox-only `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `STRIPE_MEMBERSHIP_PRODUCT`, `STRIPE_COMMUNITY_JOINING_PRICE`, `MEMBERSHIP_PAYMENTS=sandbox` and `COMMUNITY_JOINING_TEST=1` on staging. Confirm the sandbox endpoint points to the isolated app and captures the Checkout, invoice and subscription events listed above. Include `customer.updated` if testing billing-email sync from the portal. Replay the pending €7 event and confirm recorded activation in HQ. Run a fresh end-to-end clock journey on staging for renewal failure and recovery, interval switching, cancellation and reactivation, and reconcile listing visibility around the exact grace deadline. Check protected launch and archived posts alongside paid posts.
2. **Boris and Ezequiel — authorise isolated delivery.** Set `TELEGRAM=on`, the dedicated test `TELEGRAM_BOT_TOKEN`, and the test group's `TELEGRAM_GROUP_ID`. Grant the bot administrator access to the test group for membership checks and posting, and have each synthetic recipient start the bot. Set the three bot-specific sticker IDs via the documented [sticker lookup and delivery walkthrough](TELEGRAM_STAGING_HANDOVER.md#published-simbacasa-the-pride-sticker-pack). Supply a verified email sender and dedicated test inbox in `MEMBERSHIP_TEST_EMAILS`, with either staging `ZEPTOMAIL_SEND_TOKEN` or `RESEND_API_KEY` and `MEMBERSHIP_EMAIL_FROM`. Verify mailbox receipt in addition to provider acceptance and replay events to check duplicates.
3. **Boris and Ezequiel — approve production settings before activation.** Confirm VAT treatment separately for joining and recurring membership, Stripe Automatic Tax and registrations, the exact 42-day launch window and timezone, and final withdrawal/refund conditions. Keep the approved live price IDs, signing secret, sender and job schedule in production configuration only after approval. The existing payment routes are sandbox-gated. Enabling live payments requires a separately reviewed release. No live Stripe setting, deploy or community message was changed in this verification.

### Zoho staging allowlist and delivery check

Since 19 Dec 2026 hosted staging sends billing emails to every member (subjects unmarked, exactly as production; `.invalid` addresses skipped), so it behaves like production; no allowlist is needed there. A local machine that imitates staging still uses `STAGING_TRANSACTIONAL_EMAIL_RECIPIENTS=hello@simbacasa.com`, and other recipients are blocked rather than forwarded. The final transport repeats the allowlist check. The legacy production account email configuration and sender settings were not changed.

The local Zoho EU ZeptoMail sender accepted three messages to the approved address and returned a provider reference for each. The tests covered the account verification link issued to a synthetic applicant, a membership confirmation queued for a synthetic member, and a failed-payment notice generated by the membership worker. Reprocessing the queue sent no duplicates. Two non-allowlisted probes were blocked before dispatch. Zoho API acceptance was verified. The available browser session did not show the approved mailbox, so mailbox receipt remains unconfirmed. Application approval, ID decisions and joining activation notifications are Telegram flows in the current implementation.

Hosted staging needs a ZeptoMail EU send token from the mail agent authorised for the verified `MEMBERSHIP_EMAIL_FROM` sender. Store it as `ZEPTOMAIL_SEND_TOKEN` in staging only. Check the three messages in the approved Zoho mailbox or their final delivery status in the authorised ZeptoMail logs. Provider-managed Stripe receipts and invoices are outside this app allowlist. Keep staging Stripe in sandbox mode with synthetic customers and the approved test address.
