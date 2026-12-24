# Home Search alerts local review

**Changed 23 Dec 2026 (Ezequiel's decision):** alerts are wanted on staging and production. There is no on/off setting, and alerts go to every member who turned them on, as in production. The recipient lists below apply to local machines only. Where this page says hosted delivery is disabled or needs an allowlist, this paragraph replaces it. Alerts need an active membership, are text only, and every message has a link that turns alerts off without signing in. The photo, album and opt-out descriptions below are replaced by this. All pending migrations up to 0090 must be applied first, and the privacy notice wording still needs approval.

Search alerts remain off until a member selects a frequency and a delivery channel. Verified account email or an authorised Telegram chat is required for the chosen channel. Members can change or disable alerts from My Posts. Legacy frequency values without a channel do not opt anyone in.

Alerts use the existing saved-search filters, qualified results and current posting visibility. They cover offers published after opt-in, display newest first in daily summaries and omit near matches. The worker deduplicates by member and offer across searches and delivery channels. Known delivery failures follow the existing retry path. Ambiguous failures are held to avoid sending duplicates. The daily job processes daily summaries and eligible instant retries. Reciprocal matching for indefinite swaps remains deferred.

Migration 0084 adds the channel preference and delivery transport, and retains opaque search IDs in the member’s alert delivery history so deleting one overlapping search does not cause a second delivery. Account and listing deletion still cascade. Apply 0084 to a disposable database before running this code locally. This migration has no backfill and has not been added to the hosted migration hook.

The settings always show. Local delivery requires explicit test email or chat allowlists and the existing provider restrictions. The automated delivery tests intercept provider requests.

Local galleries:

- Search alert settings, email and Telegram examples: http://127.0.0.1:4002/search-alert-review/
- Existing stay review pages: http://127.0.0.1:4002/stay-review/

## Communication templates

Immediate email uses the established transactional email frame, a large cover image, a listing button and a plain-text alternative. Daily email shows the five newest qualifying offers as detailed entries. It follows them with up to 35 compact links and gives the exact remaining count if further results exist. The final link opens Explore for a single saved search or My Posts when several searches contributed. Both email formats have direct links to manage alerts or open the settings with “No notifications” selected. Turning alerts off still requires the member to save.

Immediate Telegram sends one photo with an inline listing action and a management link. A one-result daily Telegram summary uses one photo. Multiple results use one album of up to five photos, each captioned with its own listing facts and direct link. Telegram albums do not accept inline keyboards. A silent companion message carries the overflow and the matching and management buttons. Acknowledged albums are never resent automatically if the companion fails. The last album caption also links to alert settings. When a listing has no cover, the message identifies the illustrated fallback. Known cover URLs resolve through the existing sharing permissions.

Availability and advertised pricing are displayed separately from the cost of the requested stay or a qualifying flexible stay. Complete dated estimates use the existing accommodation calculator, including applicable mandatory charges. Original currencies are preserved. Refundable deposits are displayed separately. Open-ended searches never get a lifetime price.

The [local gallery](http://127.0.0.1:4002/search-alert-review/index.html) has desktop and mobile settings and daily summaries with one, five and twelve homes. The samples use synthetic listings and simulated providers.

## Hosted acceptance

- Obtain legal approval for opt-in, notification content and opt-out handling.
- Verify email delivery with synthetic accounts and a test sender and recipient allowlist. Check real email client layout, image loading and preference links.
- Verify live Telegram delivery with an isolated bot and allowlisted test chats. Telegram needs a provider-reachable isolated image URL. The current hosted Telegram allowlist does not permit `sendPhoto`, and the feature is blocked in hosted environments. Any change for isolated hosted testing requires separate approval and must retain the recipient allowlist.
- Approve the staging database target and migration plan before applying migration 0084. Run hosted staging acceptance only with isolated credentials and synthetic accounts.

Keep production delivery disabled. Add the workstream to draft PR #7 after the message templates have been visually approved.

## Local verification results

- 770 automated regression tests passed.
- 10 PostgreSQL search alert delivery tests passed with simulated email and Telegram providers.
- Type checking passed.
- Browser checks passed at the widths listed above. The opt-out link preselects the option and persistence was verified after saving. No real notification was sent.

The final refinement passed type checking, 771 regression tests and 15 targeted PostgreSQL tests across the search-alert and illustrated-offer work. Browser checks at 320, 390, 768 and 1440 px verified message layouts and the management and opt-out flow. Desktop and mobile also covered a new search defaulting to Off and all collapsed My Posts statuses.

## Approved email design

The cream email edition uses the approved Berlin panorama and static frames of the existing city artwork. Multi-destination summaries and destinations without a bundled panorama use the NoticeGlobe frame. Immediate email has one prominent photograph and the View home button. Daily email uses larger photographs for the first five homes, compact serif title links for additional homes and one matching-results button. A digest that links to several saved searches uses “View matching searches”. The existing plain-text edition and preferences links remain available.

HTML uses tables and inline styles, with Georgia and Courier fallbacks for the brand typography. Light and dark browser previews cover property images, missing photos and long multi-destination summaries. Hosted inbox rendering and delivery still require isolated acceptance testing. The branded image fallback remains subject to the existing public listing eligibility checks.

Release candidate changes cover the Search Alert settings, alert delivery, migration 0084 and approved email templates. The desktop NoticeGlobe layout and optional Telegram listing announcements are separate local work.

## Multiple channels and Explore handoff

Published Home Seeker posts can use Email, Telegram or both with one frequency. Removing the last channel switches alerts off. Delivery records and deduplication are channel-specific. Explore passes compatible filters into an editable draft and leaves Search Alerts off. Independent saved searches and Browse-only alerts remain deferred to V1.1.

Migration 0086 extends the preference constraint from 0084 without rewriting single-channel preferences. Production delivery remains disabled pending legal review, hosted migration approval and isolated email and Telegram acceptance tests.
