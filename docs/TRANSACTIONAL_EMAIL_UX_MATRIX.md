# SimbaCasa transactional communication matrix

The catalogue retains 20 scenarios in English and German (40 previews). The offline preview inventory includes examples and the retired routine expiry recap for design and compatibility review. Runtime notices use the applicant, invoice, contract, and publication records. The review does not change sending switches, provider settings, entitlement rules, or the approved Telegram text and stickers.

| Event | Trigger and timing | Channel | Member outcome |
| --- | --- | --- | --- |
| Confirm email | Account email challenge issued. The link expires after 24 hours. | Email | Confirm my email. The link does not approve or activate an account. |
| Ready to join | Approval, email confirmation, and identity verification are all complete and activation is pending. Either order of the approval and email steps is supported. | Email and Telegram | Join the pride opens activation. Telegram uses the applicable paid or free version. |
| Community welcome | Verified community activation succeeds through a waiver or confirmed payment. | Telegram | Welcome and configured welcome sticker. No publishing membership is implied. |
| Publishing membership contract | First settled subscription invoice with recorded consent. | Email | Paid publishing agreement, actual contribution, term dates, and contract reference. Independent of Telegram. |
| First paid publishing period | Stripe confirms a paid period. | Telegram, with the separate contract email when applicable | Confirms publishing access. A combined publication confirmation requires a matching published offer or open search. |
| Renewal reminders at 30 and 7 days | Upcoming eligible renewal with no cancellation. Current or scheduled amount is used. | Email or Stripe, per existing configuration | Manage membership, with the cancellation link. Superseded reminders are dropped. |
| Payment failed | Stripe reports the renewal invoice unpaid. | Email or Stripe, per existing configuration, and the existing Telegram heads-up | Manage membership. Communicates the recorded publishing grace and unpaid deadline. |
| Payment still due | Existing invoice remains unpaid in the configured follow-up window. | Email or Stripe, per existing configuration | Manage membership. A reminder for the existing invoice. |
| Membership ending | Paid access ends within seven days, no newer period exists, and affected paid posts remain visible. | Telegram when reachable, with eligible email fallback | Advance warning with the expiry and publishing grace dates. Email includes the affected post count. |
| Membership ended, posts still visible | Historical routine expiry recap. | No new routine sends | Its bilingual template remains available in the preview catalogue. Prior claims still prevent a redundant grace reminder. |
| Posts still online | No earlier warning or expiry recap reached the channel, paid posts remain visible, and the member still has at least a day to act. | Telegram when reachable, with eligible email fallback | One reminder before the grace period ends. |
| Posts hidden | Visibility reconciliation actually paused eligible paid offers or searches after grace. | Telegram when reachable, with eligible email fallback | Count of affected posts and access to My posts. Launch-protected posts are excluded. |
| Publishing reactivated | New confirmed period after expiry, or recovery of an unpaid invoice. | Email and Telegram | Publishing access is active. When the same transaction restores posts, the confirmation reports how many returned. By email after a new purchase only when posts came back online, as the contract email already confirms the rest. |
| Reactivated with new offer or search | The recorded payment journey points to a specific offer already published or search already open. | Email on applicable reactivation and Telegram | View my post or View my search opens the corresponding live post. If publication comes later, it gets its own normal Telegram confirmation. |
| Posts restored later | Daily reconciliation actually restores eligible posts after the earlier reactivation. | Email and Telegram | Separate restoration update with the recorded restored post count. It does not fire the new-publication trigger. |
| Unpaid membership ended | Existing unpaid-closure rules close the open invoice. | Email, per existing configuration | Community access remains active. Protected launch posts keep their existing treatment. |
| Cancellation received | The cancellation declaration is recorded. | Email | Receipt of the declaration. An unresolved effective date is followed up separately. |
| Cancellation confirmed | The cancellation date is resolved or the membership is cancelled through the account. | Email, with existing Telegram cancellation update where applicable | Effective date and continuing community access. The fallback uses one selected language. |
| Withdrawal received | The withdrawal declaration is recorded. | Email | Receipt only. Eligibility and a refund are separate events. |
| Refund confirmed | The refund is confirmed as succeeded. | Email or Stripe, per existing configuration | Actual refund amount and payment-method information. |

Provider delivery is claimed before sending. Billing retries a definite rejection through the existing queue and holds an ambiguous response for review. Telegram uses a per-event claim and does not replay ambiguous sends. The activation Telegram and email use independent claims scoped to the application or account lifecycle. Retrying or editing a published listing does not produce a new-publication confirmation. A later restoration is queued in the same transaction as the restored post. Immediate reactivation freezes the combined decision and restoration under the same owner transaction.

## Staging checks still required

- Verify trigger order, destinations, selected language, test-versus-live separation, and provider inbox delivery using isolated Zoho and Stripe test records.
- Exercise payment before publication, publication before notification dispatch, renewal during expiry, overlapping cron runs, and restoration delayed by a listing limit.
- Test definite provider rejection and ambiguous delivery, and check that stale expiry warnings are dropped.
- Compare the 40 previews in Outlook, Apple Mail, and Gmail in light and dark modes. No layout or asset changes were required for the UX refinement.
- Confirm with the product and legal owners which payment and renewal notices are handled by Stripe before changing the existing delegation settings. Confirm whether future single-channel coordination should extend beyond discretionary expiry notices. Essential contract, cancellation, withdrawal, and refund notices remain independent of Telegram.
