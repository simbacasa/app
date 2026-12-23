# SimbaCasa launch membership and activation

Implementation and staging handover for the 15 December 2026 product decisions. The [approved product brief](https://docs.google.com/document/d/1I_8hLDYIr014DLg_xRC3iaPTcPZ8eaDfai8RkbkUMo4/edit) and the attached implementation specification supersede earlier pricing, recurring availability reminders and success-based payment decisions.

For the subsequent standard PostgreSQL run, connected Stripe sandbox results and completed HQ follow-up, see [Staging verification](./MEMBERSHIP_STAGING_VERIFICATION_2026-12-15.md).

> **23 December 2026.** Prices and rules below are historical where they differ from [V1.0 as agreed](DECISIONS.md#v10-as-agreed-ezequiel-23-dec-2026).

## Previous state

The feature branch had Telegram sign-in and group checks, reusable private invites, protected ID evidence, HQ review, email verification, Stripe test-mode recurring monthly billing, cancellation and withdrawal declarations, publication idempotency, post limits and individual publication history. Group membership previously promoted a pending user to member status. ID approval completed onboarding immediately. Test billing and listings still used older contribution labels and the retry period could grant publishing rights.

## Changes in this implementation

- Invitation eligibility is separate from application approval and activation. The [current admission rules](INVITATION_ADMISSION.md) accept either confirmed Telegram group membership or a reusable, revocable personal link.
- Completed application submission is the accepted ID submission after the email check. The launch waiver is saved at submission and cannot be changed by later approval. The existing manual review records approval and verification method. An approved verified applicant without a waiver remains in the activation step until a confirmed test payment. The additive migration preserves existing member access and gates new and pending accounts. Historic Telegram auto-promotions used the same status as manual approval. Verify the ambiguous historical cohort before deciding whether any records need individual backfill.
- The €7 joining flow uses a separate one-time Stripe Checkout with a per-account lock, retry protection and a unique Checkout Session/payment reference. A signed paid Checkout event, matched to the approved application, activates the profile. A return URL cannot grant access. This payment is excluded from recurring publishing credit. The hosted test checkout requests a Stripe invoice. Configure Stripe email delivery in test mode and review durable joining-contract confirmation before launch.
- One paid publishing membership offers €5 per month or €30 per year and accepts higher whole-euro contributions. The selector and server validate independently. Existing subscriptions retain their recorded amounts, paid periods and history. Scheduled changes use two Stripe schedule phases with no proration. Provider invoice confirmation determines paid publishing access.
- New publishing requires a paid period outside the explicitly configured free launch. Offers and searches published during launch keep their own entitlement. Known paid posts remain visible for seven days after the paid period ends. The same visibility conditions govern marketplace discovery and automated offer distribution. The daily job changes visibility and only restores posts hidden by membership expiry when their owner, dates and listing limits permit it. The daily job also checks billing state against Stripe.
- Recurring availability checks no longer send reminders or pause posts from the daily job. Existing saved confirmation records and manual availability actions remain. Recording a successful connection no longer presents a payment prompt or triggers membership. Matching and reviews remain separate.
- Consent-based analytics allowlists a small set of client-side funnel events. No amounts, account identifiers, URLs, application answers or ID evidence are included. HQ groups database-recorded stays by arrangement or historical stay ID for the monthly connections view. Remaining funnel event coverage and reconciliation across historical recording paths still require work.
- The bilingual legal copy is a working draft. Existing cancellation, withdrawal, receipt and confirmation routes remain in place. No legal sign-off is implied.

## Migration and rollback

Apply 0061_community_activation.sql after 0057 through 0060 in a disposable database first. The migration adds community fields, joining-payment and scheduled-change tables, and permits a distinct listing pause reason. It preserves current paid periods, post IDs, historic publication entitlements and member records. New accounts take the new path and existing pending invited applicants retain the invitation provenance already recorded.

Roll back application code first if necessary. Stop the new Checkout and reconciliation jobs before rollback. Retain the additive tables and recorded payment and activation history. Older application code does not enforce the new activation gate, so restoring older code on a deployed launch database needs a coordinated access-control rollback. Do not remove columns or constraints while a real subscription change, unresolved payment or expiry pause exists.

## Test configuration

- One date, CHARGING_STARTS (YYYY-MM-DD, Berlin): the first paid day. Applications submitted and posts published before it are part of the free launch. With no date, nothing is free. (Replaces the earlier start, end, timezone and two free-launch switches, 17 December 2026.)
- Existing recurring Stripe test credentials and webhook signing secret, MEMBERSHIP_PAYMENTS=sandbox, one active recurring membership product, EUR inclusive prices with simbacasa_monthly_5 and simbacasa_annual_30. Existing compatible prices can be reused.
- In Stripe test mode only, create or identify the separate one-time EUR inclusive €7 joining price and set STRIPE_COMMUNITY_JOINING_PRICE and COMMUNITY_JOINING_TEST=1. No live Stripe settings were changed.
- Set up the Telegram bot and grant it administrator access to the existing group. Use test recipients and an isolated group for message delivery tests.
- Configure approved tax settings and confirm actual invoices. Product and legal review must approve the joining withdrawal and refund process, invoicing, VAT classification, provider roles, ID evidence retention, cancellation disclosures and marketplace classification before production.

## Completion gates

- Validate end-to-end approval, waiver, joining charge, webhook replay, delayed payment, annual renewal, scheduled interval transitions, statutory withdrawal and listing expiry in a representative Stripe test environment.
- Review local migration and database test results separately from Stripe. A disposable browser review can use synthetic applicants and the existing HQ tools.
- Finish the remaining approval and additional-information workflow, audit reviewer throughput for 2,000–3,000 applications, and document exception escalations. An external ID provider is outside the approved integration scope.
- Finish complete EN/DE browser screenshot coverage, analytics for server-confirmed funnel events, the reconciled unique successful-connections KPI, and notification review. Retain three-, six- and twelve-month pricing review checkpoints.
- Confirm the treatment of historical pauses and posts without unambiguous paid or launch entitlement records. Confirm which availability expiry behaviour should ship.
- Review [BGB § 356a](https://www.gesetze-im-internet.de/bgb/__356a.html), [BGB § 312k](https://www.gesetze-im-internet.de/bgb/__312k.html) and [Stripe subscription schedules](https://docs.stripe.com/billing/subscriptions/subscription-schedules) with the appropriate reviewer.

## Initial local verification on 15 December 2026

- Applied migrations through 0061 to an empty disposable PostGIS database. TypeScript passed and the unit suite passed 465 tests. The five targeted database suites passed 55 tests covering approval and activation, mocked subscription billing and annual scheduling, publishing rights, post limits and expiry notices.
- The full database run was interrupted after PGlite's shared engine mixed concurrent database connections and timed out in the Telegram suite. Targeted results were collected with a one-connection application pool and sequential fixture creation where needed. Repeat the full integration suite against standard PostgreSQL/PostGIS before staging sign-off.
- [Local sign-in and synthetic profiles](http://127.0.0.1:4021/sign-in?next=%2Fjoin%2Factivate). Select Cleo to see the approval and joining-payment screen at desktop and mobile widths. The preview uses a disposable database and disconnected Stripe and Telegram integrations. It therefore displays the unavailable-checkout state.
- Expiry notices use stored deduplication keys and distinguish known expiry, the grace period and listings actually hidden. End-to-end external delivery and the more detailed funnel and reporting remain open. No external delivery, live Stripe configuration, production data, or deployment was involved.


## V1.0 contextual membership acceptance

The information above records the December 15 implementation. New memberships now use the approved annual contributions at `/membership`. Happy Roar is €20, Mighty Roar is €30, and Supporter Roar offers €50, €75, €100 or a custom whole-euro amount from €30. The same publishing benefits apply at every contribution. Existing monthly agreements retain their original terms.

- `/membership` shows information, setup, selection, the paid membership overview or payment recovery as appropriate. The previous profile membership URL redirects there and preserves return and recovery query parameters.
- Annual contribution changes require fresh consent to the displayed amount and renewal date. The server checks both against the requested amount and Stripe’s current term, then stores the consent wording separately in the existing billing event history. The existing contract snapshot remains available. The next phase uses the same subscription and billing date with no proration.
- Joining and voluntary support remain separate from publishing membership. The existing Support SimbaCasa screen remains a local or staging preview. Its simulated one-time payment has no membership effects.
- Visual approval, fresh sandbox Checkout, signed webhook replay and remaining hosted checks are recorded in the [staging preflight](staging-v1-preflight.md#contextual-membership-acceptance). No migration is required.
