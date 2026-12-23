# V1.0 staging acceptance and synchronisation

## Ready and verified

- Staging's annual membership flow charges through Stripe Sandbox. Finn's €20 annual payment, activation, contract email and PDF download passed earlier. Cancellation receipt arrived, with publishing access continuing through 23 December 2027. Do not reuse Finn for withdrawal.
- Stripe's English and German hosted previews showed the annual amount, cancellation wording, required terms and explicitly payable final buttons. An updated unpaid picker was verified locally at €20, €30 and €42, with €29 rejected and a full-width button at 390 px.
- On staging, the Home Offer draft accepted two sample photographs in one picker selection. Replacing the cover preserved both photos and the publishing editor. The synthetic draft stayed unpublished.
- Local staging baseline: type checking and 820 regression tests passed. Ten disposable-database experience, feedback and photo-editor tests passed.
- Release candidate: annual Checkout layout, Photon error-cache fix and duplicate-email messaging were brought over in scoped commits. Type checking and 806 regression tests passed. Fifty targeted membership, onboarding, identity and Search Alert tests passed on the disposable database. The local production build passed with the disposable database and the existing Google font assets. This is not a native PostgreSQL/PostGIS result.

## Boris

- Complete a separate authorised Sandbox payment for an eligible withdrawal fixture, then verify the withdrawal receipt, refund and access from that account.
- After Gil's provider result is present in HQ, record community approval and verify his next activation step.
- Verify native iPhone camera capture and an actual desktop file-dialog cancellation with the synthetic draft. The multiple-file browser selection does not verify operating-system drag-and-drop.
- Open the signed-in unpaid staging picker at desktop and mobile widths using an available synthetic account below its post limits. Finn's paid account shows management instead of the picker.

## Ezequiel

- Use the existing authorised Didit Sandbox configuration for Gil's existing session. No matching credential was available locally. Check signed delivery and HQ independently of email and approval. Stripe Identity has local callback coverage and remains open for synthetic staging completion.
- Check `HOME_SHARING_EXPERIENCES` and the arrangement ID for Cleo and Finn's completed stay. Two private check-ins are separate from public review eligibility. The public route requires a recognised arrangement, two eligible participants, a completed end date and the 14-day window. The public flow, notifications and reveal remain unverified on staging.
- Check Stripe delivery attempts for Finn's two events. The enabled staging subscription destination subscribes to both events. Stripe still reported one pending destination per event, which does not identify the pending endpoint.
- Inspect the hosting log for the Home Offer extraction error reproduced in staging. Finn reached the active-search limit before the Home Seeker extraction form. Use a second authorised fixture to exercise that category.
- Confirm native PostgreSQL/PostGIS, the migration ledger and approval for 0090. Do not deploy the candidate's strict edit-transition logic on staging before that gate.
- Track the two HQ report dispatches with the separate Zoho audit in the preflight. No test resend, queue drain or Zoho change was made during this pass.

## Mandatory email launch gate

- [ ] Before enabling production email delivery, request every production URL under `/brand/email/` represented in the launch build's email artwork catalogue. Use anonymous HTTPS GETs and confirm a successful PNG response for each asset. The staging audit found 36 production panorama URLs returning 404. Repeat the check on the approved production build and record the result here before enabling sends.

## Remaining operational acceptance

- Daily Search Alerts need a controlled actual email and personal Telegram delivery, followed by opt-out, replay checks and preference restoration. Do not run a broad worker to produce an isolated test. Strict edited-offer transitions remain gated by migration 0090.
- Withdrawal/refund, unpaid staged picker, provider callback delivery, public stay review and mobile camera acceptance remain open. Cross-client mail rendering and provider quota recovery are tracked separately in the preflight.
- Keep production deployment and real payments outside this acceptance pass.

## Development state

- Hosted staging baseline `1cd1d0d` passed Vercel deployment. Local worktree `local/v1-staging-acceptance` mirrors it and served the verified €42 picker. The ordinary local checkout `local/simbacasa-next` remains at `235b32b`, a staging ancestor with untracked work and a filesystem index timeout during inspection. Use the separate worktree for the V1.0 preview.
- The release branch and staging still differ in Ezequiel's approved automatic Telegram announcements, Search Alert consent and delivery, payment/identity configuration, and migrations 0088–0089 versus candidate-only 0090. The scoped release update retains those branch differences pending a dedicated reconciliation and staging approval. Do not promote the current candidate as interchangeable with staging.
- The branch difference audit also confirmed that the local branch has no committed work outside staging's ancestry. Preserve its uncommitted material and ad hoc review assets.

## Latest branch comparison and staging email

See the [functional and migration comparison](v1-branch-reconciliation.md). Zoho quota recovery, HQ notification status and the mandatory production artwork gate were integrated across the acceptance worktrees. The inline wordmark remains staging-only. The fresh app-triggered verification reached the authorised team inbox in desktop Outlook, with the centred PNG visible while external images were blocked. No verification link was opened, so Finn's existing verified address was preserved. The fresh approval and personal Search Alert, Gmail and native mobile checks are incomplete. Staging HQ showed both report notifications pending without a dispatch record. No synthetic applicant met all approval prerequisites and Gil's Didit attempt was expired.

## Final reconciliation and acceptance

See the [V1.0 branch comparison and open acceptance checks](v1-branch-reconciliation.md). Verify the hosted migration ledger before approving migration 0090. Confirm provider acceptance and inbox receipt separately.
