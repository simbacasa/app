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
month and year. Replies are public too. The completed experience count measures arrangements separately
from reviews received. The four structured answers, confidential reports and
moderation history are restricted to authorised staff. Profiles use the same
visibility rules for positive, uncertain and negative recommendations.

Home offer details show only published guest reviews whose completed
arrangement is explicitly tied to that listing. The current schema has no
stable home identifier across separate offers. A newly published offer
therefore starts without stories unless it retains the original listing ID.
The contact sidebar links to the member's experience section, which includes
completed arrangements across their host and guest roles.

## Reviews: decided by Boris on 28 Dec 2026

The code is in `src/lib/home-sharing-experiences.ts`, `src/lib/review-reports.ts` and `src/lib/stay-news.ts` (migration 0095).

- **The answer names the person:** "Would stay with Cleo again", "Would host Finn again". All three answers are public and have the
  same neutral colour. "Maybe" and "No" need a few words. Totals only appear from three reviews on.
- **The form** starts with the review. The four questions for our team come second and are optional.
- **News:** the invitation and the reminder, a message when the other person has written and one when reviews are out. By Telegram, or
  by email when Telegram can't reach someone. Whoever writes second sees both reviews on screen and gets no message.
- **One public reply** by the person the review is about. They can reword it or take it back.
- **Reporting** is for the person the review is about. HQ can ask the writer for their side, then removes the review with a reason or
  keeps it. Both hear what was decided. Reasons: fake, insulting, discriminatory, private details, used as pressure. Seeing it
  differently isn't one. If the report says that the stay never took place, the review is hidden until HQ has decided. That works once per report.
- **After a "No"** the form asks privately what went wrong: what fits, what happened and whether we should get in touch. It's optional and
  never holds up the review. It becomes a concern about the stay, with the same alert, readers and deletion rules (docs/STAY_FEEDBACK.md).
- **"No" in HQ:** the overview shows every "No" until someone has looked at it.
- **Deleted accounts:** reviews that person wrote stay, signed "Former member", without photo, link or their answers for our team. Their name,
  handle and contact details are taken out of the text and the reply. What the text describes can still point to them.
  Reviews by a suspended or removed member go with the account, and so do reviews about the person who deletes theirs.
  Bringing those back when someone rejoins waits for the lawyer.
- **Terms and Privacy Notice** mention all of this. The wording is open for the lawyer.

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

## When plans change

Decided by Boris on 27 Dec 2026. The code is in `src/lib/home-sharing-experiences.ts`,
`src/lib/stay-dates.ts` and `src/lib/stay-news.ts` (migration 0094).

- **The guest hears what was recorded:** home, dates and host, with a "This isn't right" button. No extra confirmation step.
- **Cancelling** works until the move-in day, that day included. The other person is told by Telegram, or by email if that fails.
- **Shorter stays:** either of them can shorten a stay until it ends. The other is told and the review opens on the new
  move-out day. A longer stay is recorded from the open dates as usual.
- **Dates back online:** a stay remembers which nights it took out of the offer (`stay_offer_nights`). Once a stay is cancelled,
  shortened or didn't take place, the host can put them back into the same post. It is the same publication, so it needs no
  new membership. Nights someone else has by now stay out. The two-post and one-per-city limits still apply.
  A price for the whole stay needs a look unless exactly that period is open again.
- **"No, it didn't"** is saved. The stay then doesn't count, nobody is reminded and no review is shown. It can be taken back
  until the review window closes. The other person can still write a review. If they do, HQ sees the disagreement and can
  count the stay, so nobody can hide an honest review by saying it never happened. If it really didn't take place, HQ leaves
  the stay out and the disagreement is closed.
- **Open-ended homes** ask who is staying too. The move-out day can be added later by either of them.
- **An entire period that already began** is recorded from today.
- **A suspended member** loses their name and picture on the other person's stay page. The page itself stays, with the dates
  and the way to the team.

The review route, profile section and Telegram review notices are always on
(Ezequiel, 24 Dec 2026). There is no on/off setting. Migration `0054_confidential_stay_concerns.sql` separates confidential concerns from ordinary check-ins in the existing private feedback table. Keep `REVIEWS_ENABLED` off. The
existing reviews table stores one row per arrangement and author. Immediate
mutual publication is set in the submission transaction. Unilateral publication
after the deadline is enforced by the profile query. The query projects the
approved community fields explicitly. Telegram deduplication uses the existing
notice records to distinguish the invitation from the reminder.

## When the guest tells us first

Decided by Boris on 28 Dec 2026. The code is in `src/lib/stay-claims.ts`, `src/lib/post-outcomes.ts` and `src/lib/stay-claim-news.ts` (migration 0096).

- **"Whose home is it?"** is asked when a member marks a search as found. They pick a home they asked about, search by the host's
  name or @username, or choose "Someone outside SimbaCasa". A guest without a search uses "Add your stay" on their own profile.
  Homes are listed under the member who shares them, so the guest finds the person first and then chooses the home. The photo of a home
  that is offline shows only to a guest who was in touch about it.
- **A stay in several parts** at the same home goes in at once with "Add other dates" (Boris, 29 Dec 2026). The host confirms all dates
  together and can put them right first. They share one arrangement, so each side writes one review, after the last dates. When the
  guest repeats dates we already know, the host is only asked about the new ones. When the host records one part themselves, the other
  parts stay open.
- **The host confirms.** Until then it is a row in `stay_claims`, never in `stays`, so it doesn't count and can't be reviewed. Otherwise
  anyone could claim a stay and review a stranger. The host can put the dates right first. A yes records the stay like any other and
  takes the nights out of the offer. If the host records the same stay the usual way, the guest's request is settled with it.
  Confirming a stay that is already over also answers "Did this stay happen?", so the host goes straight to the review (Boris, 29 Dec 2026).
- **One message per guest.** The host gets one message about the same guest in 30 days, however often the guest corrects the dates, takes
  it back or asks again. My Posts always shows the current question. Once the host has confirmed a stay, the next one is a new message.
- **Our team helps** if the host says no or hasn't answered after three days. HQ shows these stays under Connections. A stay our team
  records counts straight away and can't be undone by one of the two.
- **"Did you find someone?"** goes out once when a home's or a search's last dates have passed and no stay, claim or found dates are
  recorded. By Telegram, or by email if that fails, and on My Posts for 30 days. A yes leads to the same steps. A post that gets new
  dates and ends again is asked about again. Posts without an end date aren't asked about.
- Claims are deleted 12 months after the last answer, or with either account.

## Legal review before launch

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

## Listing lifecycle and property location

- Each posting leaves discovery as soon as its final open period is covered. Partial confirmations take only the covered dates out of availability. Preserve the recorded stay or covered-period record so Shared experiences, connection reporting and eligible restoration still work.
- An offer and a search have independent availability. A confirmation updates the posting and periods the member actually selected. A name or overlapping dates alone are insufficient to identify a specific counterpart posting.
- Discovery and distribution exclude elapsed dates using the Berlin calendar and exclusive move-out dates. Daily maintenance removes elapsed availability and expires posts with no remaining dates. Future open-ended periods keep their existing reconfirmation rules.
- Collect a city and offer an optional known neighbourhood. Resolve coordinates on the server to the neighbourhood centre or city centre. Exact addresses can be exchanged privately when members arrange a stay. Remove common street-address and coordinate patterns from text before AI extraction and publication. Keep the existing instruction to leave private details out of free text and photographs.
- Keep the post and minimally necessary connection records for existing restoration and Shared experiences. Expired availability and obsolete location identifiers have no ongoing use. Apply the existing account deletion workflow to archived posts as well.

### Legacy location review and rollout

Start with aggregate counts by city and country in an authorised environment. Count `private_address IS NOT NULL`, `NOT location_is_coarse`, and rows missing a reliable city centre. Do not export street addresses or coordinates for review.

Stage a mapping from the existing city and country, using reliable city or neighbourhood records already held or a lookup of those coarse labels. Review ambiguous names with authorised staff. Do not send legacy street addresses to a geocoder. Replace the old display address with the public label and replace latitude, longitude and the spatial index value in the same transaction. Clear `private_address` and set `location_is_coarse`. Retain the posting ID, owner, dates and connection references. Have the member reselect the city where the existing city cannot be resolved reliably.

Dry-run the mapping and affected row counts first. Verify Explore, NoticeGlobe, matching, Telegram text and owner editing on a staging copy. Separately review archived free text, correction baselines, drafts, location lookups, backups and existing Telegram copies for residual addresses. Use the existing retention schedule for backups and follow the approved legal hold process for any exceptional records. Billing and identity verification records are outside this property-location cleanup. Run a production scrub only after the mapping, retention decisions and rollout have been approved.

## Location interface review

Confirm the city using the country-labelled autocomplete. The recognised neighbourhood list is optional and appears only when supported. An extracted city and neighbourhood are hints until the member confirms the city. Listings show neighbourhood and city, or city and country for city-only offers. Maps use an area overlay. Existing currency and Telegram routing continue to use the resolved country and public city location.

The local Brand Lab offer-location page compares the real form with a known neighbourhood, a city-only choice and a labelled synthetic extraction result. The refined NoticeGlobe comparison supports original, daylight and daylight-with-thread modes with a fixed UTC time and orientation. The symbolic thread uses no member data and stops during discovery or direct globe interaction.

## Where members find their experiences

- **Name (Boris, 29 Dec 2026):** members see "Shared stays" as the heading on profiles, on a home's page and in both windows. The empty text is "No shared stays yet." A single text is still a review, as in "Write a review".
- Profiles list reviews on the page background, like the homes above them. The author's photo and first name light up together and lead to their profile. The rest of the review isn't a link and a long review unfolds in place with "Read more". On My Posts and the own profile each stay shows the picture of the home and says who stayed with whom. A click anywhere on it opens the stay (`/experiences/<id>`), which only its two members can see. The stay window shows the home, with a link to its post while the viewer can open it. The sticker leads to the other member's profile. Once published, both reviews are shown in it, under the same rules as on the profiles. The summary leaves out answers nobody gave.
- **Current stays are on My Posts, all others on the own profile** (Boris, 30 Dec 2026). My Posts shows "Your stays" below the member's homes and searches only for stays that are ahead, going on, waiting for this member's review or with dates that are free again (`isCurrentStay`). The rest, also stays without a review and cancelled ones, are under "Your past stays" on the member's own profile, together with "Add your stay". The way into most stays is on the post itself: every active home has "I've found someone" (or "Mark as rented") and every active search has "I've found a home" as a button with a key. The handover guide is one line below "Your stays" while a stay is ahead or going on, not one per stay (Boris, 30 Dec 2026), and isn't on the profile. Nobody else sees that list, and other members' view of a profile is unchanged. A note at the top of My Posts appears only while a review can be written or dates of a stay are free again.
