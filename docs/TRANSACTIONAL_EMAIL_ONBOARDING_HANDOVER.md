# SimbaCasa email and onboarding handover

## Template source and export

The approved review supplied the bilingual headings, subjects, visual structure, transparent wordmark and five static lion illustrations. The catalogue lives in `src/lib/transactional-email/catalogue.json`. The table-based shell and renderer live in `src/lib/transactional-email/render.ts`. Runtime messages keep the confirmed event’s recorded data and plain-text alternative. A contract includes the stored checkout wording, its recorded version, the full agreed amounts and dates, and the cancellation and withdrawal destinations. HTML escapes every line of member-provided text.

Run `npm exec --offline -- tsx scripts/export-transactional-email.ts /path/to/output` from the repository. The output includes 38 HTML imports, 38 text alternatives, the original transparent PNGs, a subject and preheader manifest, and an offline comparison page with desktop, 390 px, dark-background and image-hidden modes.

## Trigger mapping

| Scenario | Existing event or queue |
| --- | --- |
| Verify email address | Fresh challenge from account email or application step |
| Membership confirmation | Confirmed first subscription invoice with the stored contract and checkout consent |
| Renewal in 30 days or 7 days | Existing daily query for the active period and a scheduled renewal without cancellation |
| Membership reactivated | Confirmed reactivation or renewal recovery with no eligible restoration or completed combined publishing journey |
| Membership ending | Existing ending notice for affected paid listings and a known end |
| Membership ended | Existing expiry notice for affected paid listings |
| Failed renewal payment | Existing confirmed cycle invoice failure |
| Outstanding payment | Existing failed-payment reminder query and its grace-period check |
| Refund | Confirmed succeeded refund unless Stripe refund notices are enabled |
| Unpaid membership ended | Existing unpaid close-out queue after final processing |
| Cancellation received | Persisted cancellation declaration |
| Cancellation confirmed | Existing profile cancellation or final effective-date confirmation |
| Withdrawal received | Persisted withdrawal declaration |
| Posts visible during grace | Existing grace reminder only when affected posts qualify |
| Posts paused | Existing membership-expiry update for affected paid posts |
| Posts restored | Confirmed payment recovery with eligible posts restored |
| Membership and offer published | Existing combined reactivation decision after a confirmed offer publication |
| Membership and search published | Existing combined reactivation decision after a confirmed search publication |

First purchase keeps its contractual confirmation. Its existing publishing completion remains on the existing channel. The combined emails use the current reactivation email trigger. No new email is sent merely because checkout has returned. Existing Stripe receipt delegation, Telegram scheduling, dispatch keys, retry windows, allowlists, and provider timeout reconciliation remain in force. Already queued plain publishing notices without typed metadata retain the safe existing fallback.

## Placeholders

| Field | Source |
| --- | --- |
| `message_lines[].line` | Localised, confirmed plain text split into lines. This can include ordinary event copy, immutable legal records, quoted dates and references, or a confirmed post title. |
| `action_url` | An optional absolute, same-origin link for the relevant app action. Required for verification. The short-lived token is appended only by the existing challenge flow. |
| `summary[].label`, `summary[].value` | Optional contract display rows, generated from the recorded interval, total including applicable tax, start, renewal, reference and terms version. |
| `site_url` | Validated app origin for cancellation and withdrawal links. |
| Subject and preheader | Fixed catalogue text per scenario and language. |
| Artwork | Stable public HTTPS paths under `/brand/email`. The site must serve these before an isolated provider rendering test. No recipient-specific image URLs. |

## ZeptoMail setup after approval

1. Use a separate EU test Mail Agent and synthetic recipients explicitly approved for testing. Keep production flags, addresses and templates as they are.
2. Upload the HTML and configure the subject and alias from the manifest, one per locale and scenario. Disable open and click tracking in the Agent. Exercise the conditional action and line iterator in the Merge info preview.
3. The application currently sends the shared rendered HTML and authoritative text together through the existing EU API and outbox. This preserves multipart content and supplies a working API path from the same source as the imports. The hosted-template API uses `template_alias` (or `template_key`) and `merge_info`. Its published send-template fields do not document a custom plain-text override. Keep the direct multipart path until a hosted-template test demonstrates the equivalent legal text part and rendering. Do not retry with a second route after uncertain delivery.
4. Verify the MIME parts without logging challenge URLs, contract details or recipient information. Validate expired challenge handling, disabled images, forced dark mode, public image availability, broken-link behavior, and deduplication in the isolated Agent.
5. Check Gmail, Apple Mail and Outlook on their actual desktop and mobile clients before enabling provider changes. The browser comparison does not certify email-client rendering.

Official API reference: https://www.zoho.com/cpaas/help/api/email-templates.html

## Onboarding decisions

Personal invitations go from Telegram sign-in to the application. Applicants enter through a verified personal invitation or confirmed membership in the existing Telegram group. Telegram messaging permissions remain separate from admission. The application saves the motivation, email challenge and rules acceptance, then opens the identity check. The complete submission is recorded when the two ID photos are accepted. Identity retry remains separate from application rejection. Identity photos are never included in an email or saved to browser storage. Their existing private storage and HQ audit path remain.

Email confirmation and HQ review are independent. If the person qualifies for the existing joining waiver, whichever of email confirmation or HQ approval completes last activates the account in the existing user transaction. A non-waived account still follows the separate joining contribution rules. No annual publishing payment step is introduced into onboarding. Member access still requires approval, verified identity, confirmed email when required and account activation. Pending and rejected applicants use the existing server guards.

The no-onboarding-payment direction and the explicit instruction to preserve the existing joining contribution differ for non-waived applicants. The existing joining fee and waiver have been preserved. Removing the one-time joining contribution is a separate business decision.

## Approval boundary

The local design review uses synthetic content and inert upload, email and follow-up controls. Actual invitation redemption, Telegram communication, verified activation and secure upload use the app routes. After approval, consolidate provider import and email-client validation into one implementation handover. Verify the sandbox Agent’s rendering before preparing a production change.

## Final verification and notification decision

The combined publication decision is shared by the existing paid and reactivation notice worker. It requires a confirmed payment and a recorded publishing attempt whose offer or search is still published. For a first purchase, the existing worker can send the combined Telegram notice; the email is the independent contractual membership confirmation. For a reactivation, the worker can queue the combined email as well as dispatch its existing notice. The email outbox, suppression and idempotency guards remain in effect. The contract is recorded at successful first-subscription invoice processing and does not wait on a post. No trigger was broadened in this refinement. Before enabling a combined first-purchase email, agree whether to suppress the equivalent Telegram notice and confirm the behavior of delayed publication recovery.

## Production approval checklist

- Confirm the isolated EU Agent, explicitly approved synthetic recipients and owner access to actual Gmail, Apple Mail and Outlook clients.
- Import or update templates only in the isolated Agent. Confirm stable HTTPS paths for the transparent wordmark and five lion assets, and verify that conditional fields escape text without losing line breaks.
- Inspect actual message MIME for equivalent plain text and HTML, including contractual details and cancellation and withdrawal actions. Keep the existing direct API workflow available until equivalent hosted-template delivery is verified.
- Keep open and click tracking off. Verify retry policy, uncertain provider acceptance and outbox reconciliation without resending the same event through a second channel.
- Confirm synthetic invitation, HQ, email-token and joining-fee cases, plus existing member and legacy subscription compatibility.
- Obtain deployment approval before changing any production provider credentials, templates, flags or routes. Monitor accepted/review/retry counts after an approved rollout and retain the prior renderer for rollback.
