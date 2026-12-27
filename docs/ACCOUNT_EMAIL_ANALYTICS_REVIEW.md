# Account email, declarations and analytics

## Product specification

Community applications request a personal motivation, private account email and the existing agreement. Email verification requires explicit submission from a single-use link. The challenge expires after 24 hours. Members can correct an unconfirmed address or resend the confirmation. New applicants must confirm email as well as satisfy existing community and identity requirements. Existing activated members can verify from their profile without losing access. Allow at least 90 days of reminders before reviewing a deadline. An address from Stripe never establishes ownership of the account email. Stripe can receive the verified account email as a checkout suggestion.

The cancellation and withdrawal dialogs keep their existing public and authenticated submission paths. Receipt wording confirms receipt. Stripe processing and refund records determine the actual contractual outcome.

## Production analytics handover

Set `NEXT_PUBLIC_GA_MEASUREMENT_ID=G-ZF7Z937XZQ` in the Vercel Production environment only. Ensure Vercel system variables are available to Next.js so `NEXT_PUBLIC_VERCEL_ENV` is set automatically. Production analytics also requires the exact canonical hostname.

Google's script runs in a hidden frame of our own (`/analytics-frame`), loaded only after consent. The frame needs `allow-same-origin`: without it GA4 sends nothing. GA4 takes our page, title and browser identifier only from `gtag("set")` before `gtag("js")` and ignores them in `config`. The Privacy, Terms and Legal Notice sections count as one page, `/legal`.

1. In GA4 Admin, open **Data streams**, select the SimbaCasa web stream and confirm the measurement ID and that Enhanced Measurement is off. Remove any additional website tags or GTM tags targeting this ID.
2. In **Data collection and modification → Data retention**, select two months for event data and turn off reset on new activity. Save and capture the resulting settings.
3. In **Data collection**, disable Google signals and ads personalisation wherever available. In **Product links**, confirm that Google Ads is unlinked and remarketing is unused. Review **Data display → Reporting identity**, keeping member IDs unconfigured.
4. In **Account settings**, turn off optional data sharing. Review and accept the applicable [Google Ads Data Processing Terms](https://business.safety.google/adsprocessorterms/). Confirm transfer mechanisms and recipients with legal counsel and update the draft notice accordingly.
5. After release approval, open a fresh browser session on the canonical domain. Confirm no Google tag or collection requests before consent or after choosing Essential only. Select Allow analytics and open About. Confirm the sanitized page view in **Reports → Realtime**, and use the browser Network panel to confirm one event per eligible navigation. Withdraw in Cookie settings and check that Google requests stop.

## Launch readiness

- Apply migration 0060 to the target database only after release approval.
- Confirm the account-email sender and provider credentials. For the proposed Zoho sender, confirm the regional endpoint, authenticated sending domain, current account quota and any ZeptoMail credits with the account administrator. No purchase was made. Account email has no on/off setting since 24 Dec 2026.
- Verify receipt at the authorised test inbox using provider credentials. Confirm SPF, DKIM and DMARC and review provider delivery logs. Determine account-email storage and deletion periods with legal review.
- Confirm the actual GA4 retention, Google agreement, transfer safeguards and browser request payload on an authorised production-equivalent host before enabling production analytics.
- Retain professional legal review of the public statutory actions and draft privacy notices.

## Change log for product review

- Simplified community application and introduced private verified account email.
- Updated cancellation and withdrawal dialogs with a compact approved lion animation and clearer actions.
- Kept the shared full and focused legal footer variants. Added Cookie settings where analytics controls are enabled.
- Added consent-gated GA4 page views with a static public-route allowlist and bilingual privacy copy.
