# V1.0 staging and candidate reconciliation

Compared staging `3789891` with release candidate `218e505` against the approved [V1.0 decisions](DECISIONS.md). The reconciliation uses explicit file selections and manual resolution of the edited-offer matching paths.

| Area | Disposition |
| --- | --- |
| Telegram announcements | Preserve automatic individual, text-only city-topic announcements and the separate owner-controlled public link. Older opt-in and summary code excluded. Contact-detail filtering remains a follow-up. |
| Search Alerts | Align paid eligibility, channel consent, signed unsubscribe links, text-only alerts and total-price matching. Preserve the candidate's persisted non-match-to-match trigger separately pending staging migration approval. |
| Membership and payments | Align annual Checkout, provider mode selection, accounting and withdrawal paths. Preserve existing terms and production-only live mode. Hosted secrets are environment-specific. |
| Identity and HQ | Align Didit primary and Stripe Identity fallback. Verification and community approval remain separate. Gil's fresh signed hosted callback remains to verify. |
| Database | Synchronise repository migrations 0088 and 0089. Migration 0090 and its transition code are approved for staging too (Ezequiel, 24 Dec 2026). Confirm the hosted ledger before approving or applying anything. |
| Email and UI | Align the inline wordmark, static artwork, quota recovery, and approved staging interfaces. Browser previews are not inbox evidence. |
| Support and reports | Explain configuration blockers to HQ owners without exposing recipient details. Record worker errors in the daily cron result. Provider acceptance and actual inbox delivery remain distinct. |
| Local work and archived art | Preserve the original local checkout and local previews. Unused artwork has no runtime role. |

## Staging acceptance still open

- Check HQ for the report dispatch blocker. Confirm the existing support inbox and daily cron configuration, then verify reports #1 and #2 reach the controlled inbox once.
- Outlook for Mac displayed the embedded wordmark with remote images blocked in the staging verification email. Real enabled-image comparison, approval and Search Alert messages, Gmail and native mobile remain outstanding.
- Resume Gil's existing synthetic application with a fresh Didit Sandbox session. Verify the signed callback, HQ approval and activation.
- Verify withdrawal and Sandbox refund, signed Stripe destination delivery, daily Search Alert delivery and opt-out, stay reviews, native photography and AI-assisted publishing. Previous instant Hamburg email and Telegram delivery remain accepted.
- Native PostgreSQL/PostGIS verification remains separate from the disposable local database tests.
