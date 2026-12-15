# SimbaCasa HQ Community & Insights

## Local review

- HQ preview at http://127.0.0.1:4037/admin/insights and public homepage at http://127.0.0.1:4021/.
- The HQ preview uses a separate synthetic PostgreSQL/PostGIS database. The regular local preview now has four approved demo hosts, four untouched applicants and clearly labelled fictional marketplace activity across ten additional destinations.
- Access follows existing HQ authentication. Owner and reviewer accounts can read the community dashboard. Only owners can query or see financial figures. HQ emits no GA4 tracking.

## Measures and coverage

| Section | Supported data | Limits |
| --- | --- | --- |
| Community | Current approved and verified totals, pending applications and outstanding checks, dated submitted, approved, verified and activated milestones | Missing legacy timestamps cannot be reconstructed. Milestone counts are dated events, and pending counts can overlap. An ordered cohort conversion rate is not available. |
| Marketplace | Current offers and searches use the same verified owner, entitlement and date rules as marketplace discovery. City supply and demand, publication trends, partial fulfilment, retained listing status and confirmed member stays are included. | Hard-deleted records are unavailable. Time to a confirmed connection uses surviving linked offer records with at least three valid examples. Multiple date blocks under one arrangement count once. |
| GA4 | Aggregate totals, period comparison, active-user trend, new/returning, device, country, channels, sources and allowlisted public pages | Consent-only population. Empty reports, thresholding and provider failures are shown explicitly. GA4 and database populations are not an exact conversion funnel. |
| Membership | Current active subscriptions, monthly and annual split, standardised gross monthly recurring revenue, first contract confirmations, recorded recurring invoices, failed-invoice identifiers and scheduled cancellations | First contract confirmations and invoice counts do not supply a complete historical renewal breakdown. Reconciled Stripe payouts and taxes are not available. |
| Cash receipts | Recorded gross membership payments and voluntary contribution amounts grouped by recorded currency, with confirmed cancellation refund counts where status was captured | Joining contribution amounts and complete refund status histories are not available from the dashboard ledger. No net revenue, inferred refund amounts or cross-currency totals are shown. |
| AI publishing | The extraction cache confirms the feature exists | It has no durable event time, failure, tokens, duration or provider billing ledger. There are no reliable historical totals or costs to report. |

## Configure GA4 reporting

1. Use GA4 property `569671852` for SimbaCasa. Verified on 15 December 2026 in Google Analytics: the **SimbaCasa Web** stream points to `https://simbacasa.com`, stream ID `16547981940`, measurement ID `G-ZF7Z937XZQ`. Property `565677829` is the separate Space Outside Time site and must never be used for SimbaCasa HQ.
2. In Google Cloud, select the approved project for this environment. In **APIs & Services → Library**, enable **Google Analytics Data API**.
3. In **IAM & Admin → Service Accounts**, create a dedicated account for HQ reporting. It does not need a broad project IAM role for access to a GA4 property.
4. In GA4, use **Admin → Property access management → + → Add users**. Enter the service account email and grant **Viewer** on that property only.
5. Production is keyless. The simbacasa.com organisation blocks service account keys (`iam.managed.disableServiceAccountKeyCreation`), so HQ exchanges Vercel’s OIDC token for a five-minute Google token. Set in Vercel Production: `HQ_GA4_PROPERTY_ID=569671852`, `HQ_GA4_SERVICE_ACCOUNT_EMAIL=hq-ga4-reporting@simbacasa-hq.iam.gserviceaccount.com` and reuse `HQ_GOOGLE_WIF_PROVIDER` (`projects/333130360296/locations/global/workloadIdentityPools/vercel/providers/vercel`), which the HQ directory check already sets. Vercel OIDC federation must stay on in team issuer mode. Setting `HQ_GA4_SERVICE_ACCOUNT_PRIVATE_KEY` instead still works where keys are allowed; it takes precedence.

   Set up on 15 December 2026 in project `simbacasa-hq`: Analytics Data, IAM Service Account Credentials and Security Token Service APIs enabled; service account `hq-ga4-reporting` with no project roles; the existing `vercel` pool and provider (issuer `https://oidc.vercel.com/simbacasa`, audience `https://vercel.com/simbacasa`, condition limited to the production subject) unchanged; Workload Identity User on the service account granted only to `principal://iam.googleapis.com/projects/333130360296/locations/global/workloadIdentityPools/vercel/subject/owner:simbacasa:project:simbacasa:environment:production`. Development and preview tokens are refused, so the dashboard shows Analytics as unavailable outside production.
6. Open HQ Community & Insights as an authorised staff member and select a range with consented traffic. Check the totals in GA4 with the same date range and property time zone. The dashboard caches successful report bundles for an hour. Reload after the cache interval to verify the displayed refresh timestamp.

The integration uses the Analytics read-only OAuth scope and Google’s aggregated Data API endpoints. Requests are bounded by timeouts and use two report batches. The synthetic HQ lane never calls Google. Live access verified on 16 December 2026: `hq-ga4-reporting` holds Viewer on 569671852 (added through the Analytics Admin API, because the GA4 Add users screen rejects `simbacasa-hq` service accounts) and HQ production refreshed successfully. GA4 showed no data for 8 to 15 December because `NEXT_PUBLIC_GA_MEASUREMENT_ID` is not set in Vercel Production, so the site sends no page views yet. A production redeploy of an older build removes the keyless path; redeploy from the latest `main`. This check also found Enhanced Measurement enabled on SimbaCasa Web. No stream settings were changed. Review that setting against the approved page-view-only tracking configuration before staging sign-off. The dashboard is independent of the marketplace launch.

Official references [GA4 Data API quickstart](https://developers.google.com/analytics/devguides/reporting/data/v1/quickstart), [GA4 access management](https://support.google.com/analytics/answer/9305587), and [GA4 report format](https://developers.google.com/analytics/devguides/reporting/data/v1/rest/v1beta/properties/runReport).
