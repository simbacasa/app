# Decisions

> **15 December 2026 update.** [Current launch model and implementation handover](MEMBERSHIP_LAUNCH_2026-12-15.md) supersede earlier pricing, activation, recurring availability and connection payment decisions below. Older contract terms remain historical records.


Product decisions that code must follow, and why. Read this before adding a
rule, a limit, an expiry, a safeguard or a new level of access. If a change
would contradict an entry here, ask Ezequiel or Boris first instead of
building it.

## V1.0 as agreed (Ezequiel, 23 Dec 2026)

This is the current list. Where an older entry or document says something else, this list wins.
Do not change these back without asking Ezequiel.

| Topic | How we want it | Earlier plan |
|---|---|---|
| Membership price | €20, €30 (preselected) or a custom amount from €30 a year. Renews automatically. | €25 a year, no automatic renewal |
| Payments | Memberships are on sale from launch day. | Only when the free period ends |
| Free period | Publishing is free until `CHARGING_STARTS`. Every text takes the date from there, also the Terms and new membership contracts, so moving it needs no code (Ezequiel, 27 Dec 2026). Only the About page says “the first six weeks after launch” instead of the date (Boris, 28 Dec 2026), so `CHARGING_STARTS` must be launch day plus six weeks. Search alerts are paid from day one. | Everything free |
| Joining contribution | Joining is voluntary for now. The suggested one-time payment is €5, with the same community access at €0. The page before joining and the page where people choose their amount say that new members may later pay a set amount, and that nobody who has joined pays to join again (Boris, 30 Dec 2026). A set amount is not decided. `CHARGING_STARTS` only governs the introductory publishing period. | Joining waiver based on the publishing cutoff |
| Post expiry | Posts with dates end when their dates pass. Open-ended posts don't expire. No one-year limit. | Every post had dates |
| Editing an open-ended post | Counts as a new publication. | Not covered |
| Editing a free launch post | Free without a membership while it stays the same post. A new city, a later end date or no end date needs a membership (Boris, 27 Dec 2026). | Every edit was free |
| Pausing a free launch post | It comes back without a membership after the free launch, as long as the city and dates stay the same or the end date gets earlier. The limits on posts still apply (Boris, 28 Dec 2026). | Bringing it back needed a membership |
| Reports | Members can report a post as "Already taken, or the owner doesn’t reply". | Not covered |
| When a membership ends | Posts from the free period stay up until their own end. Paid posts are hidden after 7 days and return on renewal. | All posts stayed up |
| When HQ removes a member | The membership ends at once and the unused prepaid days are refunded (Boris, 26 Dec 2026). Deleting an account in HQ refunds first too. The joining contribution is not refunded. A suspended member gets no refund and is not charged for a renewal. | Not covered |
| When a bank takes a membership payment back | The paid membership ends at once without a refund and no renewal is charged. Paid posts follow the rule above. HQ shows it for 14 days and the member gets an email. The account stays and they can pay again (Boris, 27 Dec 2026). | Not covered |
| Payment receipts | We send them ourselves with the invoice attached, one email per payment: in the contract email for the first membership payment, and as a receipt for renewals and the joining contribution. Members also get one email before their saved card expires, if it expires before the next renewal. Buying a membership again also sends one email, the contract email. A second one goes out only when posts came back online. Stripe's own versions stay off (Boris, 27 Dec 2026). | Stripe's receipts |
| Members we removed | They can't join again with the same Telegram account or email address for as long as we keep their short record. A matching name, or a matching ID, only shows a note to the reviewer. See [recognising a removed member by their ID](#recognising-a-removed-member-by-their-id-boris-26-dec-2026) (Boris, 26 Dec 2026). | Not covered |
| How long we keep data | Deleted automatically after fixed periods. See [how long we keep data](#how-long-we-keep-data-boris-26-dec-2026). | Kept with no end date |
| Telegram group | One post for each home and each search, in the topic for its place, with a link. No daily summary. | The same; the daily summary had replaced it |
| Number of people | Every home says how many people it suits. The host chooses it before publishing (Boris, 31 Dec 2026). | Could be left open |
| Prices shown | Always the full cost: rent plus mandatory costs, in Explore, budget filters and matching. A home with additional mandatory costs needs at least one amount, regular or one-time, and an estimate is fine. Existing posts need one at their next edit (Boris, 27 Dec 2026). | Not covered |
| Stays longer than a month | Days after a full month count as a share of the month, in the shown total, search, budgets and alerts: €480 a month comes to about €514 for a month and two days (Boris, 27 Dec 2026). A stay shorter than a month at a home with only a monthly price still costs the full month. | Every started month counted in full |
| Prices in another currency | A home always shows its own price first, with the rough amount in the search currency next to it: "£700 / month (about €836)" (Boris, 27 Dec 2026). Rates come from the European Central Bank, and from Frankfurter's average of central banks for currencies it doesn't publish. Without dates, a home without a price in the budget's unit is compared by its other rates, a month counting as 30 nights: "£170 / week (about €870 / month)". | The converted amount wasn't shown |
| Close matches | Best fit first, by the share of nights that are free and how far the price is over budget (Boris, 27 Dec 2026). Homes more than 25% over budget aren't listed. Homes free on none of the nights come last. People looking are ordered the same way, without a budget limit. Someone who gave no budget counts as 10% short of the host's price: after people who can pay it or nearly, before people further below it (Boris, 30 Dec 2026). Homes that fit entirely come cheapest first, also for flexible and open-ended searches. | Every home over budget counted the same, however far over |
| Search alerts | Part of the launch, for paying members. Others see an invitation to join. No home photos. An edited home also triggers an alert when the edit makes it fit a search, such as a lower price (24 Dec 2026). | Not covered |
| Stay reviews | Part of the launch and always on (24 Dec 2026). See [home-sharing experiences](HOME_SHARING_EXPERIENCES.md). The older reviews, which publish at once, stay off. | Hidden during the pilot |
| Stays recorded by the guest | A guest can name the home they stay in, but the host has to confirm it. If the host says no or doesn't answer for three days, our team can decide. When a post's last dates have passed with nothing recorded, its owner is asked once whether they found someone (Boris, 28 Dec 2026). | Only the host could record a stay |
| Report and contact emails | Always sent to hello@simbacasa.com, on staging too (24 Dec 2026). | An on/off setting and a separate staging inbox |
| Who sees posts | Only approved members who passed the ID check. | Basics open to visitors, whole posts after signing in |
| Active homes | Up to two, and only one per city. We don't want people reletting several homes for profit. | Up to two |
| Text limits | Display names up to 16 characters, home titles up to 70. | No limit |
| New posts per day | At most 5 in 24 hours per member, homes and searches together. Reopening a closed post counts and deleting one doesn't give it back (Boris, 27 Dec 2026). | No daily limit |
| Paid services per day | Automatic ID checks: 3 per person, and 100 a day for the site with at most 30 at Stripe. In launch week, 11 to 21 January 2027, 300 a day with at most 50 at Stripe. After that our own team checks the ID. Going back to an open check never counts. HQ shows when a daily limit was reached. Claude fills in a post from text up to 20 times a day per member and 800 times a month for the site, 1,600 in January 2027. The numbers are in `src/lib/cost-limits.ts` (Boris, 27 Dec 2026). | No daily limit |
| Bot check | Cloudflare Turnstile runs when someone sends the contact form, requests a confirmation email or asks for an invitation by email. Most people see nothing. It isn't part of the application or the ID check, so applicants have nothing extra to do (Boris, 29 Dec 2026). It needs `NEXT_PUBLIC_TURNSTILE_SITE_KEY` and `TURNSTILE_SECRET_KEY`, and is off without them. If Cloudflare can't answer our server, the form still goes through. | None |
| Hidden posts | The owner can't delete a post HQ has hidden, or publish another of the same kind in that city, until HQ has decided. Posts hidden as outdated don't stop a new one (Boris, 27 Dec 2026). | Could be deleted or replaced |
| Contact details in posts | No phone numbers, @names or links to Telegram, WhatsApp or payment services. Email addresses and other links are fine (Boris, 27 Dec 2026). | Only phone numbers and @names |
| Display names | Names that look like the SimbaCasa team are refused. Existing names stay (Boris, 27 Dec 2026). | Any name |
| Way into the Telegram group | Once someone has finished joining, the bot's welcome, their profile and the page after joining offer a link, unless they are in the group already. If the bot can't write to them they get an email. The link only sends a request, and the bot lets in finished members (Boris, 28 Dec 2026). | Nobody was told how |
| Telegram group | Suspended and removed members are taken out and blocked until HQ lets them back in. The bot needs the right to ban users (Boris, 27 Dec 2026). | They stayed in the group |
| Reports and contact emails | A second report on the same post or member is added to the first and opens it again. At most 20 contact form emails a day, then one summary (Boris, 27 Dec 2026). | Second report ignored, no cap |
| Telegram username | Required for members publishing or reopening a Home Offer or Home Search. Optional for joining, browsing, drafts and notifications. Refresh against the linked numeric Telegram account. Publishing and contacting a member use the saved username when Telegram cannot confirm it. | Publishing without a username |
| Public link to a post | The owner's choice, off by default. Share is on every live post of your own and asks who can open the link before it becomes public. Previews pin the picture up large in front of the post's city as our globe draws it, and nothing covers the picture. They start as a plain beige without the city, and people can choose teal or sunset with it. Pictures and preview texts only say that a home is available or wanted, where and when. Outsiders get a public page with the same picture that adds the home type, area and number of people. Members and the owner go straight to the full post. For Instagram there is only a story picture, because a feed post can't carry a link. Price and budget are for members (Boris, 28 Dec 2026). | Listing basics open to visitors |
| Asking for an invitation | On the public page of a post, with a Telegram account or by email. The member sees who asks, their note and, with Telegram, their username, so they can write first. A yes sends the member's invitation and the usual application follows. We never tell anyone about a no. Someone who signed in with Telegram only to ask is deleted when the request ends after 30 days (Boris, 28 Dec 2026). | Email only, and the message didn't say who asked |
| ID check | Didit first, then Stripe. Our team checks a photo and selfie for anyone who prefers that. The team still approves every account. | Manual check of a photo and selfie |
| Membership page before joining | Everyone who hasn't finished joining sees how membership works, with the one-time joining contribution first and the yearly membership second. Only members choose and pay for a yearly membership there. The page before joining is in English only (Boris, 29 Dec 2026). | The yearly options for everyone |
| 10% giving promise | In every year with a profit, SimbaCasa gives 10% of it to initiatives that help people find a home, keep it or feel at home, starting in Berlin with a focus on homelessness. The full text is on the About page, with one line at the bottom of the English membership page, away from the prices. No organisation is named before it agrees (Boris and Ezequiel, 29 Dec 2026). | None |
| About page | English only. `/about?lang=de` leads to the English page (Boris, 29 Dec 2026). | English and German |
| Staging | Open to every tester, and looks the same as production. | Limited to approved testers |
| Settings | Decided features are simply on. The only switches wanted are test or real, for payments and ID checks, in production. | Several on/off settings |

## Platform language for V1.0

Launch with an English-only interface. This covers the homepage, Explore,
navigation, buttons, filters, onboarding, verification, profiles, publishing,
matching, membership and account management. General notifications and
transactional communications are in English, with exceptions for legally
required communications.

Members can publish offers and searches in their preferred language. Keep
member-written content in its original language.

Preserve the existing English and German legal and regulatory content and
approved wording. This includes terms (AGB), privacy, imprint (Impressum),
withdrawal, legally relevant membership, payment, renewal and cancellation
disclosures, and other mandatory consumer information.

A bilingual English/German interface remains on the post-launch roadmap.
Implement it as a dedicated project with a consistent language switch.
Until then, use English for new general UI unless the task explicitly says
otherwise. Preserve existing localisation infrastructure and bilingual legal
content. Do not add partial German UI translations or build a localisation
system as part of unrelated work.

## Claude-assisted publishing

Claude has one job: prefill the existing home offer or home search form when
a member chooses to paste a post. The member reviews and completes the form,
adds photographs where required, and publishes explicitly. Manual and assisted
posts share the same data structure, validation and publication endpoints.

Preserve the original language of the post. Keep relevant details that cannot
be represented in structured fields in the description and flag them for
review. Leave ambiguous structured fields unfilled, with one exception (Boris, 27 Dec 2026):
when a post leaves out the year, fill in the next possible date and ask the member to confirm it. Apply the existing privacy
redaction and description limits.

Claude calls belong only to the initial text extraction. Matching,
recommendations, price evaluation, browsing, searching, editing and all
post-publication activity use the existing application logic.

## Matching in V1.0 and after launch

V1.0 uses rule-based eligibility, pricing and ranking. Claude only prefills
the structured publishing form at the member’s request. Matching does not
extract preferences from descriptions or use semantic retrieval, embeddings,
AI compatibility scores or additional AI calls. Preserve member-approved
descriptions in their original language under the existing visibility rules.

**Post-launch roadmap.** Revisit AI-assisted matching when there are enough
active listings and real search journeys to measure it against the rule-based
baseline. Evaluate whether approved descriptions can improve the ranking of
otherwise eligible results, with hard requirements still enforced by rules.
Before using member content, review data permissions and assess ranking
quality and whether explanations are clear to members. No schema or matching
infrastructure is needed for this proposal at launch.

## Fewer rules (Ezequiel, 8 Dec 2026)

**We are not maximising security. We want the fewest rules that let us
operate well.** Every rule is something members trip over, something to
explain, and something that can go wrong. Add one only when there is a real
problem it solves, not a theoretical one. Being careful with our own data does
not mean being exaggerated about it.

Applied so far (the ID photo entries describe our own upload, which Didit has replaced):

- **No automatic expiry of ID photos.** *(Changed: photos nobody has reviewed are deleted after 7 days. See
  [Identity check with Didit](#identity-check-with-didit-ezequiel-23-dec-2026).)* Admins look at submissions often and
  the photos are deleted as soon as an admin decides. A job that deletes
  photos on a timer adds nothing, and it can go wrong and delete something we
  still wanted to look at. (A 14-day and then a 28-day expiry were both
  removed.)
- **A generous ID photo size limit (10 MB), and one compression pass.** The
  form shrinks photos to 1600 px, which is enough to read an ID and usually
  under 1 MB. The photos are deleted right after review and storage is cheap,
  so a tight limit (2 or 5 MB, with several compression passes) only causes
  failed uploads.
- **Posts stay up until their dates pass, also when a membership ends.** *(Changed: since V1.0 this only
  applies to posts from the free period. See the list at the top.)*
  Pausing offers when a membership ended would bother members and add ways
  for things to break (paused posts, Telegram posts removed, renewing and
  "putting it back up") for a problem we don't have. Without a membership a
  member just can't post new things or change existing ones.
  See `docs/PAID_PUBLISHING.md`.

What stays, because it costs members nothing: ID photos in their own private
bucket, admins reading them only through the site with each view logged,
upload keys tied to the uploader.

## Who sees what (Ezequiel, 9 Dec 2026)

> **Changed since.** Posts are now visible only to approved members who passed the ID check. See
> [Post visibility](#post-visibility) and the list at the top.

Three levels, in `src/lib/access.ts`:

| Who | Sees |
|---|---|
| Not signed in | No posts. Sign in with Telegram first. |
| Signed in with Telegram | Whole posts: photos, description, note, approximate location. Not who posted them, no contact. |
| Approved member (or admin) | Also the names and photos of the people, and getting in touch. |

Why: we don't want posts to turn up elsewhere on the internet. A Telegram
sign-in keeps them away from search engines, link previews and archives,
which is how that usually happens, and we know who is looking. Anyone can make
a Telegram account, so it doesn't stop someone determined to copy posts, but
the listing basics already go to the Telegram group anyway. Requiring
approval just to look would make newcomers wait for nothing.
The street address and Telegram handles never show on a post, at any level.
Hosts can name their street, if they like (Boris, 28 Dec 2026). The map then shows a circle
of 500 m around it, never centred on the street itself. We don't ask for a house number. We save
only the circle, never the street. Without a street, the map shows the neighbourhood or city.
In cities whose neighbourhoods we know, a new home needs one, so that it has its place on the map
(Boris, 1 Jan 2027). The street or its number fills it in, otherwise the host picks it. "Mine isn't on
the list" is an answer too.

## Where posts go on Telegram (Ezequiel, 9 Dec 2026)

- **Homes and searches go to the same place**: the SimbaCasa group for their
  location, in the same topic. No separate "People looking" topic or group,
  so nothing gets lost.
- **A home swap is posted twice**: in its location's group, and also in the
  swap group if there is one.
- Local testing copies the real setup exactly: one test group per real
  SimbaCasa group, same topics and routing; only the ids differ.

The group has one topic per place (Ezequiel, 10 Dec 2026), in
`src/lib/telegram-topics.ts`. The topic ids go in `TELEGRAM_TOPICS`:

- **Berlin** is split by length of stay: up to 3 months, 3–6 months, 6 months+.
  A search counts its dates; a home counts its longest stay still ahead.
- **Germany outside Berlin**, and one topic per country: Mexico, Brazil,
  Portugal, France, South Africa, Great Britain, Italy, Netherlands,
  Switzerland, Greece, Austria, the Nordics.
- **Spain**: the Balearic Islands and the Canary Islands have their own
  topics; the rest of Spain is one topic.
- **United States**: east of 100° W goes to the East Coast topic; the rest to
  the West Coast topic.
- **Indonesia**: Bali has its own topic; the rest goes to Others.
- **Everything else**: Others.
- **Swaps** are also posted in Home Swapping: a home with a swap destination,
  and a search that offers the searcher's own home.
- When an edit changes the place or the length of stay, the post moves to its new topic.
- An open-ended home or search counts as the longest stay.

**Confirmed 23 Dec 2026 (Ezequiel):** every home and search gets its own post in the group, so people can search
and scroll there. This replaces the daily summary of counts per city and the separate "Also share on Telegram"
option, which are removed. Posts are text with a link: no photos, names or contact details. The owner's public
sharing choice only affects the public link on the website.


## The bot must be able to message you (Ezequiel, 9 Dec 2026)

Telegram's sign-in screen has an "Allow messages" switch that starts off, and
sites can't turn it on. So:

- Before the first Telegram sign-in on a device, we explain the switch and
  ask people to turn it on.
- Right after signing in, we check (without sending anything) whether the bot
  can write to them. If it can't, they must open the bot and press Start
  before continuing.
- Asking for an email as a second channel is still to be decided.

### V1.0 home search match notifications

- Published Home Seeker posts can explicitly opt in during publishing or from My Posts. Alerts start off. One frequency applies to all selected authorised channels. Bot connection is independent of permission to publish. Independent saved searches and Browse-only alerts are deferred to V1.1.
- Alerts use confirmed matches for newly published offers and offers that qualify after match-relevant edits. An offer already announced to the same member on a channel is not sent again. Near matches, tentative dates and uncertain budget comparisons can remain in Explore and are excluded from alert delivery.
- The worker groups eligible matches by member and delivery channel. It sends a daily summary or an immediate alert according to the saved preference, deduplicates per channel, and retries explicit delivery failures while avoiding repeats of uncertain sends. Alerts are part of the launch (Ezequiel, 23 Dec 2026). They have no on/off setting: decided features are simply on. A local machine only writes to the test recipients in `SEARCH_ALERT_TEST_EMAILS` and `SEARCH_ALERT_TEST_CHAT_IDS`. They are a paid feature from launch day, including during the free publishing weeks, so memberships must be on sale from day one (Ezequiel, 23 Dec 2026). They need an active membership (paid, or granted by the team), checked when saving and again before each send. Everyone else sees the feature with an invitation to join. If a membership lapses, sending pauses and the setting is kept. Alerts are text only, without home photos. Every alert has a signed link that turns all alerts off without signing in, and each choice is recorded with its time, channel and wording. Before switching alerts on, the pending migrations up to 0089 must be applied and the privacy notice wording approved.
- AI-assisted matching, reciprocal matching for open-ended swaps and a dedicated personal matching dashboard remain post-launch work.

### Launch membership contributions

New publishing memberships are annual. Happy Roar is €20 and Mighty Roar is €30, initially selected. Supporter Roar offers €50 by default, €75, €100 or a custom whole-euro amount from €30. All contributions carry the same publishing rights. The suggested one-time joining contribution is €5 after approval and identity verification. Members can join for €0 or choose a paid whole-euro amount from €1, within the existing checkout limit. Joining and one-time support remain separate from annual membership.

The free publishing launch and protection for eligible launch posts remain in place. The approved Berlin-time charging start requires confirmation before activation. Browsing and community contact retain their existing membership and identity requirements. Ordinary cancellation ends at the end of the current paid period and starts a seven-day listing visibility grace period. Protected free-launch posts are exempt. Existing agreements keep their original terms. See the [launch handover](MEMBERSHIP_LAUNCH_2026-12-15.md).


## Identity check with Didit (Ezequiel, 23 Dec 2026)

Didit replaces our own ID photo and selfie upload. Passing it marks the person's ID as checked and nothing more:
the team still approves every application in HQ. Approving asks Didit to delete the documents.

Our own check is the alternative (Boris, 26 Dec 2026; Ezequiel, 27 Dec 2026). Didit comes first, then Stripe. The verify screen offers
our own check from the start, because joining may not depend on agreeing to an automated comparison of faces (EDPB Guidelines 3/2019,
paragraph 86). The team can also open it for someone in HQ. The person then uploads an ID photo and a selfie to us, and the team compares them in HQ.
It needs the private `R2_ID_BUCKET`. Without it the person only sees that we'll be in touch.

How we do our own check (Boris, 27 Dec 2026):

- Boris and Ezequiel do these checks. Only signed-in HQ staff can open the photos and every view is logged.
- Both photos are deleted after the review. We keep the result, the time, who reviewed it and the protected code from the name and birth date.
- Photos nobody has reviewed are deleted after 7 days and the person is asked to verify again.
- If the photos don't work, the person can send new ones or contact us. If someone objects to a decision, the other one of the two takes a second look.
- We don't offer a video call as another way to check an ID.

Staging and local machines always use Didit's test account (`DIDIT_SANDBOX_*`). Production has one switch,
`IDENTITY_CHECKS=sandbox` or `live`; `live` uses `DIDIT_LIVE_API_KEY`, `DIDIT_LIVE_WEBHOOK_SECRET`,
`DIDIT_LIVE_APPLICATION_ID` and `DIDIT_LIVE_WORKFLOW_ID`. Didit's webhook address is `/api/id-check/didit-sandbox/webhook` in both modes.

### Stripe Identity when Didit doesn't work (Ezequiel, 23 Dec 2026)

A Didit problem must not stop anyone from joining. The verify screen offers "Having problems with this verification?".
It explains the change and takes the person straight to Stripe Identity, without waiting for the team or for Didit's deletion.
If Stripe can't open a check, nothing changes and Didit is still offered. If Stripe can't read a photo or match the selfie, the person can try again,
because nobody reviews checks at Stripe (27 Dec 2026). HQ shows which provider each person used and
lists everyone who switched, so the team can ask them what happened. No staff notification is sent.

It is open to everyone. Stripe follows the same `IDENTITY_CHECKS` mode as Didit, with `STRIPE_IDENTITY_SANDBOX_*` or
`STRIPE_IDENTITY_LIVE_*`: `KEY`, `WEBHOOK_SECRET`, `SCOPE` (any fixed UUID) and `REFERENCE_SECRET` (32 characters or more).
Its webhook address is `/api/id-check/stripe-sandbox/webhook` in both modes.

### Interrupted identity checks (Ezequiel, 26 Dec 2026)

Nobody may get stuck because an identity check was interrupted. When the person opens the verify screen, SimbaCasa asks
Didit or Stripe for the current status. An unfinished check offers "Continue" and an expired one starts again at once.
The application and confirmed email stay as they were. A pass still counts if its message was lost or arrived late.
The daily job asks about every open check before its documents are due for deletion.

If Didit sends a check to human review, the person sees that we're taking a closer look. Someone on the team approves or
declines it in Didit and SimbaCasa follows. HQ shows these as "Needs review in Didit". The person can still move to Stripe.

## Recognising a removed member by their ID (Boris, 26 Dec 2026)

Profile names can be changed, so we also compare the real name. When an ID check passes, SimbaCasa reads the name and birth date
once from Didit or Stripe and stores only a protected code made from them. Nobody can read the name from it. For an ID the team
checks by hand, the reviewer types both in before approving. HQ shows a note if a removed member has the same code, or the same
birth date and one of the names. Nothing is blocked by it.

- Every member gets a code, because Didit and Stripe delete their copy long before we might remove someone. It goes with the account.
- Accents, capital letters, umlauts written out and middle names don't matter. Someone with a new last name is still noted through
  the birth date and first name.
- People checked before this was built have no code. HQ says so when an application could not be compared.
- It is always on, with no switch (Ezequiel, 27 Dec 2026). `IDENTITY_CODE_KEY` is the secret that protects the codes: 64 hex
  characters, one per environment, never changed. Without it the daily job reports an error. The privacy notice has to explain the
  codes before this reaches the live site. Stripe's restricted key also needs to read "Recent Detailed Verification Results".

## How long we keep data (Boris, 26 Dec 2026)

Agreed as the proposal for the lawyer. All periods are in `src/lib/data-retention-policy.ts`, so a change there is enough,
together with the privacy notice. The HQ log also has its period in the database (migration 0092).

| Data | Kept for |
|---|---|
| Member we removed: profile, photos, posts and drafts | 6 months |
| Member we removed: name, Telegram ID, email, ID code, reason and refund | 3 years from the end of the year |
| Declined application, or one never finished | 6 months |
| Request for an invitation, with the account of someone who signed in only to ask | 30 days. After a yes, 30 days from the answer |
| Account without a visit or a paid membership | 2 years, with a warning email at least a month before |
| Saved draft | 12 months after the last edit |
| Ended post | 12 months after it ended |
| Stay a guest told us about | 12 months after the last answer. The recorded stay is separate |
| Contact message | 12 months after it was solved |
| Report | 3 years from the end of the year, or 6 months if dismissed |
| HQ log and private stay feedback | 3 years from the end of the year |
| Concern about a stay | Open: until HQ closes it, also when an account behind it is deleted. Closed: 6 months, or until either account is deleted. Longer only for a specific legal claim, with a reason and a review day (Boris, 27 Dec 2026) |
| Contract emails, cancellation and withdrawal forms | 6 years from the end of the year, also when the account is deleted |
| Expired sign-ins and finished clean-up tasks | 1 month |

- Invoices and payments stay at Stripe for 8 years. We don't delete them.
- A suspension should be temporary. HQ is reminded after three months and decides. Nothing happens by itself. The same goes for a concern that is still open.
- We never delete an account for inactivity if the warning could not be sent.
- A report stays when the post it was about is deleted.
- Photos in drafts go together with the account.

The clean-up is part of the system and runs once a day everywhere, with no switch (Ezequiel, 27 Dec 2026). HQ shows under Data
clean-up what is due and when the next record will be. Photos left over from accounts that no longer exist are only deleted on the
live site. Staging and local testing share a bucket, so each would take the other's photos for leftovers. HQ lists them there.

## Essential email and Telegram

Telegram remains the sign-in and community communication channel. Ask for email in paid Stripe Checkout and use that private billing address for contractual communication. Keep the public declaration paths usable for people who cannot sign in. Stripe owns payment documents. SimbaCasa owns the contract and declaration confirmations. See [Email collection and transactional delivery](TRANSACTIONAL_EMAIL.md).

See [account email, declarations and analytics review](ACCOUNT_EMAIL_ANALYTICS_REVIEW.md) for the updated account email decision, implementation and launch checks.

## Homes offered only as a swap (Boris, 1 Jan 2027)

A member who only wants to swap needs no price. They say where they'd like to stay and either enter dates or leave them open. The
post then says "Swap only" where the rent would be, or "Swap only, dates open" in one line. These homes appear in Explore like any other, but
a budget or a saved search for a rental leaves them out: they match when the other person asks for swaps or offers a home of their
own. Nothing else about posts changes.

"Comes with a pet" and "Plants to water" are optional notes on any home, with a filter in Explore. Hosts say which pet in their own text. They are never a requirement and
a home without them says nothing about it.

## House guide (Boris, 1 Jan 2027)

A host can write short notes about their home, shown as notes on a fridge and always called "House guide". There is no switch to turn it
on: writing a note starts it and taking all notes off ends it. Nobody sees it until the host shares it with one guest whose stay is
recorded. That guest can read it until the last day of the stay, and the host can stop sharing at any time. The guest hears about it once.
Both can print it, keep it as a PDF or copy it as text, which is also how a host gives it to someone who isn't a member.
The guest can leave the host a note once the stay has started. In a swap each host shares their own guide.
The guide is optional and changes nothing about a post. Hosts are asked to send door codes and passwords on Telegram instead.

## "Still free" on homes (Boris, 1 Jan 2027)

A host can say in My Posts that their home is still free. The home's page then shows "Still free, confirmed 3 days ago" for up to four
weeks. Putting a home online or changing its dates counts too. It is voluntary: nobody is reminded, and no home is paused, hidden or
ranked lower without it.

## Administration only on HQ (Ezequiel, 15 Dec 2026)

Staff who can see ID photos must sign in with two-step verification. So all administration lives on HQ (`hq.simbacasa.com`): Google staff accounts with enforced two-step verification, roles and an audit log. The member site has no admin pages or endpoints any more. `/admin` and `/api/admin` answer 404 there, and a Telegram sign-in with the `is_admin` flag opens nothing. The flag now only decides who receives staff alerts on Telegram, and those alerts link to HQ. The password login stays for isolated local testing only. See [HQ production readiness](HQ_PRODUCTION_READINESS.md).

### HQ staff are the Google organisation (Ezequiel, 15 Dec 2026)

Anyone with a simbacasa.com Google account who signs in with two-step verification gets into HQ as an owner. Their first sign-in enrols them, so the Google Admin console is the staff list: add a person there to give access, suspend them there to take it away. `scripts/manage-hq-staff.mjs disable` still shuts an address out for good, and an address or Google ID that was disabled, or that later belongs to someone else, is never re-enrolled automatically.

Google does not reliably say in its sign-in token whether two-step verification was used. So the Google organisation enforces two-step verification for every account (with a one-week setup period for new people), and at each sign-in HQ also asks Google's directory whether the person has two-step verification turned on, which closes the setup-week gap. No answer means no entry. HQ asks without a stored key: Vercel's production identity is trusted by Google (workload identity pool "vercel") to act briefly as the "HQ directory reader", whose only privilege is reading users. If Google does report the method in the token, HQ still requires two-step. Refused HQ sign-ins log the reason, never the token.

HQ has no 15-minute fresh sign-in window for sensitive actions: staff who signed in with two steps can act for their whole four-hour session. This includes removing or deleting a member and managing safety flags (Boris, 26 Dec 2026), and exporting invoices and changing an applicant's ID check provider (Ezequiel, 27 Dec 2026).

## Post visibility

Browsing real Home Offers and Home Searches on NoticeGlobe or elsewhere on the website requires sign-in, community approval, completed onboarding and identity verification. Visitors can see the Globe artwork and information about joining. Each post owner can separately opt in to a limited preview for anyone with its shared link. This is off by default and can be withdrawn. Opting in never makes a post discoverable on the public Globe. Full post details, profiles and contact details remain subject to existing member access rules. Every post is also announced in the Telegram group, whatever its public link setting.
