# V1.0 staging and candidate reconciliation

## 24 December implementation update

The comparison starts at hosted staging `6ab4e0e` and candidate `5dc30d9`. The candidate and isolated local preview selectively incorporate Ezequiel’s `8d7c386` and `b23d601` and the saved-drafts change `573d063` already merged into staging. Runtime source matches staging apart from a whitespace difference in membership renewal. The candidate retains its archived artwork and its environment-specific deployment guard. The original working checkout was left intact.

| Area | Reconciled state |
| --- | --- |
| Dependencies and sign-in | Staging lockfile preserved. Next.js 16.5.3, better-auth 1.7.32 and sharp 0.35.6. Server session lookup no longer asks Telegram for sign-in settings. |
| Location and AI | Geoapify, region suggestions, saved neighbourhood coordinates, bilingual privacy text and the revised structured AI extraction are aligned. Geoapify and Anthropic credentials remain environment-specific. |
| Support and stays | Reviews and support delivery follow the updated staging implementation. Provider acceptance and actual receipt are tracked separately in the [engineering handover](v1-engineering-handover.md). |
| Search Alerts | The staged 0090 SQL and optimised before/after matcher are aligned. The hosted no-match-to-match delivery matrix is still open. |
| Private drafts | 0091 and its application code are aligned. This accepts the implementation into source control. Hosted migration approval and ledger verification remain separate. No migration or provider setting was changed. |

## Earlier reconciliation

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
