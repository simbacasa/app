# Decisions

> **15 December 2026 update.** [Current launch model and implementation handover](MEMBERSHIP_LAUNCH_2026-12-15.md) supersede earlier pricing, activation, recurring availability and connection payment decisions below. Older contract terms remain historical records.


Product decisions that code must follow, and why. Read this before adding a
rule, a limit, an expiry, a safeguard or a new level of access. If a change
would contradict an entry here, ask Ezequiel or Boris first instead of
building it.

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
review. Leave ambiguous structured fields unfilled. Apply the existing privacy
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

Applied so far:

- **No automatic expiry of ID photos.** Admins look at submissions often and
  the photos are deleted as soon as an admin decides. A job that deletes
  photos on a timer adds nothing, and it can go wrong and delete something we
  still wanted to look at. (A 14-day and then a 28-day expiry were both
  removed.)
- **A generous ID photo size limit (10 MB), and one compression pass.** The
  form shrinks photos to 1600 px, which is enough to read an ID and usually
  under 1 MB. The photos are deleted right after review and storage is cheap,
  so a tight limit (2 or 5 MB, with several compression passes) only causes
  failed uploads.
- **Posts stay up until their dates pass, also when a membership ends.**
  Pausing offers when a membership ended would bother members and add ways
  for things to break (paused posts, Telegram posts removed, renewing and
  "putting it back up") for a problem we don't have. Without a membership a
  member just can't post new things or change existing ones.
  See `docs/PAID_PUBLISHING.md`.

What stays, because it costs members nothing: ID photos in their own private
bucket, admins reading them only through the site with each view logged,
upload keys tied to the uploader.

## Who sees what (Ezequiel, 9 Dec 2026)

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
- The Explore rules determine eligibility and affordability. A confirmed match covers the requested stay without tentative dates. A strong near match has only an availability shortfall, with at least 80% of nights covered, or has no more than 20% tentative nights. Strong near matches go into the daily digest.
- The Telegram delivery worker uses the existing daily job and sends at most one digest per member per Berlin calendar day. It skips uncertain previous sends to avoid duplicates and retries explicit Telegram failures.
- AI-assisted matching and a dedicated personal matching dashboard remain post-launch work.

### Launch membership contributions

New publishing memberships are annual: Happy Roar at €20, Mighty Roar at €30 and Supporter Roar from €30 in whole euros. Every contribution carries the same publishing rights. After application approval and verification we suggest a one-time €5 community joining contribution. Each applicant chooses the amount, from €0 to €5; paid amounts start at €0.50, Stripe's minimum, and €0 activates without checkout. The launch waiver now only decides which launch notices someone gets. The recurring plan remains optional for browsing and community contact. Ordinary cancellation ends at the end of the current paid period and starts a seven-day listing visibility grace period. Protected free-launch posts are exempt. Existing agreements keep their original terms. See the [launch handover](MEMBERSHIP_LAUNCH_2026-12-15.md).

## Essential email and Telegram

Telegram remains the sign-in and community communication channel. Ask for email in paid Stripe Checkout and use that private billing address for contractual communication. Keep the public declaration paths usable for people who cannot sign in. Stripe owns payment documents. SimbaCasa owns the contract and declaration confirmations. See [Email collection and transactional delivery](TRANSACTIONAL_EMAIL.md).

See [account email, declarations and analytics review](ACCOUNT_EMAIL_ANALYTICS_REVIEW.md) for the updated account email decision, implementation and launch checks.

## Administration only on HQ (Ezequiel, 15 Dec 2026)

Staff who can see ID photos must sign in with two-step verification. So all administration lives on HQ (`hq.simbacasa.com`): Google staff accounts with enforced two-step verification, roles and an audit log. The member site has no admin pages or endpoints any more. `/admin` and `/api/admin` answer 404 there, and a Telegram sign-in with the `is_admin` flag opens nothing. The flag now only decides who receives staff alerts on Telegram, and those alerts link to HQ. The password login stays for isolated local testing only. See [HQ production readiness](HQ_PRODUCTION_READINESS.md).

### HQ staff are the Google organisation (Ezequiel, 15 Dec 2026)

Anyone with a simbacasa.com Google account who signs in with two-step verification gets into HQ as an owner. Their first sign-in enrols them, so the Google Admin console is the staff list: add a person there to give access, suspend them there to take it away. `scripts/manage-hq-staff.mjs disable` still shuts an address out for good, and an address or Google ID that was disabled, or that later belongs to someone else, is never re-enrolled automatically.

Google does not reliably say in its sign-in token whether two-step verification was used. So the Google organisation enforces two-step verification for every account (with a one-week setup period for new people), and at each sign-in HQ also asks Google's directory whether the person has two-step verification turned on, which closes the setup-week gap. No answer means no entry. HQ asks without a stored key: Vercel's production identity is trusted by Google (workload identity pool "vercel") to act briefly as the "HQ directory reader", whose only privilege is reading users. If Google does report the method in the token, HQ still requires two-step. Refused HQ sign-ins log the reason, never the token.

HQ has no 15-minute fresh sign-in window for sensitive actions: staff who signed in with two steps can act for their whole four-hour session.
