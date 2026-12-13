# Home-sharing experiences in V1.0

Home-sharing experiences are part of the V1.0 launch scope. The existing private
stay-feedback flow remains available during development. Keep the legacy
`REVIEWS_ENABLED` switch off until the mutual review flow replaces its immediate
publication and the required checks pass.

## Eligibility and visibility

One confirmed arrangement can cover multiple date periods. The review window
opens after the last agreed period ends and lasts 14 days. A cancelled
arrangement that did not result in a stay is ineligible. One review per
participant is voluntary and available to approved community members without
a paid subscription. Drafts are private. Submitted reviews stay private until
both participants submit or the window ends. In either case, published reviews
remain subject to moderation.

Approved community members can see published reflections, recommendations,
the reviewer's first name and profile photograph, the reviewer's role and the
month and year. The completed experience count measures arrangements separately
from reviews received. The four structured answers, confidential reports and
moderation history are restricted to authorised staff. Profiles use the same
visibility rules for positive, uncertain and negative recommendations.

Home offer details show only published guest reviews whose completed
arrangement is explicitly tied to that listing. The current schema has no
stable home identifier across separate offers. A newly published offer
therefore starts without stories unless it retains the original listing ID.
The contact sidebar links to the member's experience section, which includes
completed arrangements across their host and guest roles.

## Migration and activation

Migration `0053_home_sharing_arrangements.sql` is additive. New periods
confirmed together share a generated arrangement ID. Historical periods keep
a null ID because old records cannot establish a relationship or prove that
the stay took place. They remain outside mutual review eligibility. Existing
availability and partial fulfilment calculations still use individual periods.

Cancellation is recorded per upcoming period. A partial cancellation keeps the
remaining periods, while a fully cancelled arrangement drops out of eligibility
and the HQ connection total. Cancelling dates does not automatically republish
an offer or change membership entitlements.

`HOME_SHARING_EXPERIENCES=true` enables the new route, profile section and
Telegram review notices after the migration. Migration `0054_confidential_stay_concerns.sql` separates confidential concerns from ordinary check-ins in the existing private feedback table. Keep `REVIEWS_ENABLED` off. The
existing reviews table stores one row per arrangement and author. Immediate
mutual publication is set in the submission transaction. Unilateral publication
after the deadline is enforced by the profile query. The query projects the
approved community fields explicitly. Telegram deduplication uses the existing
notice records to distinguish the invitation from the reminder.

## Legal review before activation

Prepare matched German and English amendments for the Privacy Notice and
Terms. Cover eligibility, voluntary participation, the 14-day window,
publication and pre-publication edits. Identify each field visible to the
community and each field reserved for authorised staff. Explain confidential
reports, moderation, correction and dispute requests, account deletion and
the routes for exercising data protection rights.

Confirm the legal basis, retention periods for published and unpublished
reviews, confidential reports and audit records. Decide whether any content
may be retained after account deletion and under what circumstances. Confirm
the dispute contact and process and obtain approval for both languages before
changing the live legal documents.
