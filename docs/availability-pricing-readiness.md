# Availability, pricing and currency readiness

**Staging acceptance is still open.** The location and filter refinements are local. Live Telegram delivery remains blocked by the absence of an isolated test bot and an approved test destination.

| Status | Area | Evidence and remaining work |
| --- | --- | --- |
| 🟢 | Dated budget currency | Dated Explore uses the saved or explicitly selected currency, the applicable stay quote and the same cached Frankfurter snapshot as offer and seeker fit. Unknown exchange rates go into a separate result group and are excluded from exact and near notifications. Mocked search-service tests cover conversion and provider unavailability. |
| 🟢 | Duration budget comparison | The existing Explore duration filter can quote eligible continuous stays from each availability block. Fixed arrival dates and fixed-price windows are respected. Nightly comparisons retain precision until display. |
| 🟢 | Large denominations within the existing database range | Validation now accepts the full positive range of existing PostgreSQL integer amounts. The tests cover IDR 12,000,000 monthly rent and IDR 6,000,000 deposit. A live fictional listing shows the original IDR amount. The current storage ceiling is 21,474,836.47 units per monetary field. Values above it need a storage migration. |
| 🟢 | Alternative periods | The regression suite checks that one qualifying alternative can match, elapsed and overlapping nights are not counted twice and gaps cannot satisfy a continuous stay. |
| 🟡 | Cross-surface consistency | Dated Explore, the offer detail entered from it and notification generation share the cached conversion and quote inputs. Home Seeker and offer saved-search fit use the same reference-rate converter, while date geography, alternative handling and near-match ranking still need cross-surface parity tests. Unknown budget compatibility is shown for date-qualified results. |
| 🟢 | Standard PostgreSQL | PostgreSQL 17.12 and PostGIS 3.5.6 passed 187 integration tests with the open-ended migration. The separate SQL and TypeScript parity matrix passed. |
| 🟢 | Flexible-length publishing | The Home Search editor, matching and discovery use the saved window and duration. See the latest verification below. |
| 🟢 | Open-ended posting | Open-ended offers and searches have a dedicated persisted representation, recurring price comparisons and no age-based expiry. Local browser and PostgreSQL verification passed. |
| 🟣 | Historical intent | Eight local synthetic searches have overlapping periods. Their original intent cannot be inferred. No migration or backfill is required for launch. Review historical wording and obtain member confirmation before changing the interpretation. |

Frankfurter still uses a daily cached ECB-reference snapshot and a seven-day maximum age. Listings retain the original rate and currency. Rent comparisons exclude deposits and separately stated extras. No provider or payment integration was added.

Final local verification passed application type checking and all 735 standard automated tests across 105 files. The gallery includes desktop and mobile captures of the original £940 asking price under a dated EUR budget, one-week Explore browsing and an IDR 12,000,000 listing. The browser fixtures were synthetic and removed after capture.

## Standard PostgreSQL acceptance follow-up

**Staging assessment: still open.** The database verification blocker has been resolved. Flexible-length and open-ended publishing and full cross-surface matching parity remain launch blockers.

### Database and regression verification

- PostgreSQL 17.12 and PostGIS 3.5.6 were run in a disposable, loopback-only cluster from the official [Postgres.app bundle](https://postgresapp.com/downloads.html). Migrations through 0076 applied to a new database. No production connection was used.
- The complete suite passed **182 of 182 tests across 28 files** on a fresh PostgreSQL database. The separate comparison run passed **13 of 13** lifecycle, notifications, request-period, listing-relational and reporting checks. The six cases that failed after PGlite errors succeeded on standard PostgreSQL.
- Initial standard PostgreSQL failures surfaced stale test dependencies. Publishing tests attempted to read synthetic upload keys from the real photo adapter. The tests now supply a local JPEG through that adapter while keeping byte, format and dimension validation. Two notification assertions expected copy or a language that had been superseded by the approved English launch experience. Report tests also reused rate-limit buckets between runs. The test fixtures now isolate these buckets. Production rules and wording were left intact.
- A new real-PostgreSQL regression verifies that a GBP offer is held back when its EUR budget comparison has no reference rate and that a valid rate produces one simulated Telegram notification even with concurrent attempts. No real messages were sent.
- The application type check passed. The ordinary regression suite passed **734 of 734**, following removal of the pre-launch recurring reconfirmation deadline test.

### Historical periods

The eight local synthetic multi-period searches all have overlaps. The historical source at commits `21f939f` and `8ca7029` labels the action “Add another period”. One version also explains that a flexible-dates choice invites hosts to suggest different dates. Neither instruction settles whether every historical multi-period entry meant alternative dates or distinct accommodation needs. The current alternative-matching tests are retained. Before changing how member records are interpreted, identify affected records without changing them and agree a member confirmation path. No migration or backfill was applied.

### Live verification

Fourteen fresh desktop and mobile captures show dated EUR filtering with the original GBP asking price, global EUR budget filtering, finite duration browsing, large-denomination IDR pricing, My Posts, the finite availability calendar and delete confirmation. Cancelling deletion returned to the editor on both viewports. The existing [availability and pricing gallery](http://127.0.0.1:4001/availability-pricing-review/index.html) links them.

Flexible-length publishing and editing and open-ended offers and searches are still unavailable. This means their calendar, expiration and notification behaviour cannot be accepted yet. A full live carousel and cover-photo persistence retest also remains outstanding.

Recurring reconfirmation stays off. Finite expiry follows dates, while any eventual open-ended model must stay outside elapsed-date and age-based expiry.

## Approved recurring-cost decision

**Staging remains blocked.** Recurring-cost support was added locally. Flexible-length and open-ended publishing still require the availability model, form, calendar and matching work described above. No artificial checkout date or recurring reconfirmation was introduced.

- Added optional structured total mandatory recurring costs outside rent to the Home Offer editor. The amount is in the saved listing currency and the period is nightly, weekly or monthly. The existing description remains available. No ambiguous text is parsed into money.
- Added migration `0077_recurring_mandatory_cost.sql`. It adds a nullable JSON field and updates the existing change trigger so notification eligibility can be recalculated when relevant monetary terms change. No data backfill. Historical prices, currencies, deposits and notes are retained.
- Dated matching uses a shared accommodation quote across Explore, offer fit, seeker fit and the existing notification search. Known mandatory recurring costs are added using the stay duration and existing currency conversion. The estimated comparison excludes refundable deposits. Undated Explore uses the corresponding recurring equivalent for an advertised rate.
- When a mandatory charge cannot be calculated, matching reports a rent-only comparison and does not treat an otherwise affordable quote as confirmed total affordability. An £/€ asking rate still appears in its original currency. A stored charge is an explicit declaration of costs outside rent and is never inferred from the utilities label.
- AI-assisted publishing can still supply the existing free-text cost description. Enter a structured amount and frequency in the editor when known. There is no automatic conversion from a draft description to a recurring charge.
- Location scope, presentation and ranking still need full matching parity tests across entry points. Historical date interpretations were left unchanged.

Verification for recurring costs: application type check passed, **737 automated regression tests** passed, and **183 PostgreSQL/PostGIS integration tests** passed on a new disposable database after migration 0077. The gallery includes six fresh desktop and mobile captures of the optional cost editor, original asking price with separate charge, and the €850 rent plus €100 recurring cost compared with a €900 budget. The browser verified the near-match explanation and rendered the existing editable value. No production data was changed.

## Advertised price transparency

The shared formatter now puts known mandatory recurring costs in the advertised rate. An offer with €850 monthly rent and €100 monthly charges displays €950 per month. Mixed-frequency recurring rates are estimated and labelled accordingly. Calculations use the original listing currency. Blank charge details, unspecified charges and a confirmed absence of charges are handled separately.

The offer detail and publishing editor show the underlying rent and known charges. Migration 0078 adds a nullable amount for unavoidable one-time costs. A dated stay quote includes this amount once. An undated recurring rate excludes it and flags the charge. Refundable deposits stay separate. Existing listing amounts, currencies and notes were preserved without a backfill.

The application type check and 741 automated regression tests passed. The full standard PostgreSQL/PostGIS suite passed 183 tests after applying migration 0078 to a disposable database. A focused rerun passed 10 tests, including persistence of the separate rent, recurring charge, one-time charge and deposit. The local review gallery shows fresh desktop and mobile captures of the €950 rate, its breakdown, the comparison with a €900 budget, unknown charges and the editor's calculated price. The live NoticeGlobe carousel displayed the same advertised rate. The tested transition changed the card height by 0 px at both viewport sizes. Live notification delivery and full cross-surface matching parity remain unverified.

**Launch blockers:** Flexible-length publishing, genuine open-ended offers and searches, and full availability and matching parity remain outstanding. Cover-photo persistence still needs a browser retest. Recurring reconfirmation stays off. No deployment or production data changes were made.

## Flexible-length Home Searches

The Home Search form has three modes: Fixed dates, Flexible dates and No end date. Flexible searches save an earliest move-in date, a latest move-out date and a desired length in nights, weeks or calendar months. An optional minimum and maximum widen the accepted length. The server validates the window before saving. Fixed dates and existing alternative periods still use their existing representation.

Migration 0079 adds a nullable duration field. In flexible mode the existing date columns bound the window and support the existing visibility and expiry queries. They do not represent a selected stay. Existing rows were not backfilled. A saved search expires at its latest departure date under existing publishing rules. Recurring availability reconfirmation stays off.

Matching tests the intersection of each availability block with the requested window. Adjacent available blocks can form a continuous stay. Gaps cannot. The comparison uses the proposed stay's actual dates, the host's limits and the existing accommodation quote and exchange-rate logic. Separate pricing and date qualifications remain visible when a match cannot be confirmed.

Assisted publishing accepts flexible bounds and duration separately. An explicit month-only window can suggest the next season for the member to review. The assisted extraction regression uses a simulated provider response. No live AI request or notification delivery was needed for local verification.

Open-ended availability is outside this implementation. The prior gallery captures and earlier readiness assessments remain historical records.

Final verification passed the application type check, **748 automated regression tests across 107 files** and **184 PostgreSQL 17/PostGIS integration tests across 29 files**. The automated checks cover publishing and editing, reopening after expiry or completion, adjacent availability and gaps, continuous-stay quotes, known and unknown charges and departure-boundary expiry. Currency-rate cases and the assisted draft are covered by automated fixtures.

The [local review gallery](http://127.0.0.1:4001/availability-pricing-review/index.html#flexible-search) contains 18 captures across a 1440 px desktop and a 390 px mobile viewport. The browser published searches, displayed a qualifying stay, opened the edit link from My Posts and confirmed the changed departure boundary after reopening the editor. A separate approved test member saw the saved search in Explore and NoticeGlobe. Review offers, searches and test entitlements were confined to the local preview. The standard PostgreSQL environment was preserved.


## Open-ended availability

Home Offers can start on a specified date with no fixed end date and an optional minimum stay. Home Searches can have an exact or flexible move-in preference, no fixed move-out date and an optional minimum stay. The publishing and editing forms use the same fields, including when a member reviews a draft extracted by the publishing assistant.

Migration `0081_open_ended_availability.sql` adds a nullable start day for unbounded offers and makes search checkout nullable. It adds a separate minimum-stay field for open-ended searches and keeps them out of the finite period projection. Existing finite periods and flexible-length searches retain their original data and semantics. No member records are backfilled.

A finite stay can match an open-ended offer from its actual start. Finite and flexible-length matching still require a stay to fit within one continuous availability interval. Potential ongoing matches compare recurring rent and known mandatory recurring costs using the existing exchange-rate cache. They invite members to agree dates rather than promising indefinite accommodation. One-time mandatory costs and deposits remain visible separately. There is no lifetime total. Missing costs and exchange rates are identified as unknown. The nightly search hint is stored as an integer while displayed prices and matching quotes retain their full precision.

Open-ended posts stay active while otherwise eligible until manually paused, completed or removed. Finite posts still expire at their actual date boundaries. Recurring reconfirmation, reminders and age-based pausing are disabled. The offer calendar highlights continuing availability in the visible month and labels it open-ended.

### Verification

Application type checking passed. The full automated regression suite passed **755 of 755 tests across 108 files**. The standard PostgreSQL 17 and PostGIS integration suite passed **186 of 186 tests across 31 files** after applying migrations through 0081 to a fresh local database. The database regression covers persisted unbounded records, discovery, matching, finite-to-open-ended edits, pause, reactivation and staying active after the finite expiry job runs. Assisted extraction tests used simulated provider responses for both post types. No live AI provider or real notifications were used.

The existing reciprocal swap matcher still needs two finite periods to establish a mutual exchange. This change preserves the swap preference and filters but does not infer a reciprocal match from an indefinite search. Provider extraction, exchange-rate responses and notification delivery were simulated in automated checks.

Chrome at 1440 px and 390 px published both kinds of post, opened the editors from My Posts and reloaded the changes. The 28 live captures include both kinds of post in Explore and NoticeGlobe, the offer calendar and an open-ended match with the advertised recurring costs. The [local gallery](http://127.0.0.1:4001/availability-pricing-review/index.html#open-ended) uses disposable test accounts, a sample photograph and local fixture coordinates. These checks used the actual publishing and editing endpoints. No changes were deployed or applied to production data.


## Final V1.0 acceptance review

### Implemented and verified

- Dated matching separates confirmed results from offers with tentative nights or missing capacity. The Home Search detail and Explore show those results under **Needs confirmation**. Home Offer detail and the host-side Home Seeker comparison use the same confirmation reasons. A comparison without a current exchange rate or a complete budget quote stays uncertain. The host-side comparison uses the full set of asking rates, actual availability, stay limits and fixed prices.
- The default saved-search Explore link uses the same geographic radius as the saved-search detail and Telegram notification worker. Explicit marketplace filters still narrow results. Guest count is carried through the Explore request and its detail link. My Posts links to the same matching results and respects publishing status.
- The Telegram worker uses the same dated search service. It withholds exact delivery for tentative dates or unknown capacity. Eligible tentative matches can enter the digest under the existing near-match rule. Confirmed dated messages show the accommodation total in the original currency, including known mandatory recurring and one-time costs and excluding refundable deposits. A flexible match identifies the proposed stay within the window. An open-ended result uses its recurring rate and asks members to confirm dates. The approved V1.0 match channel is Telegram. Transactional email is separate and no match-email path was added.
- The application type check and **755 regression tests across 108 files** passed. Standard PostgreSQL 17.12 and PostGIS 3.5.6 passed **187 integration tests across 31 files**. The separate SQL and TypeScript matrix passed across 396 fixture and stay combinations. Its initial failure came from fixtures with an unverified owner and a legacy fixed-price field. Two database regressions initially expected confirmed matches from fixtures without capacity. Their fixtures now specify capacity, and a separate regression proves that unknown capacity stays provisional. Historical day-number fixtures are still evaluated on their own dates.
- The notification integration tests exercised the actual Telegram transport, worker and delivery records with an intercepted HTTP endpoint and allowlisted synthetic chat IDs. They covered opt-in and approval gates, recognised versus tentative results, pauses and completion, stale or absent rates, totals in EUR and GBP, concurrent duplicate suppression, explicit retryable failures and ambiguous sends. The intercepted transport rejects all other destinations and never sends real messages.
- Chrome at 1440 px and 390 px published and edited both post types through My Posts. It confirmed the selected cover survived reload and appeared first in the detail gallery, Explore and NoticeGlobe. Both the Explore photo transition and the tested NoticeGlobe card transition changed height by **0 px** at both widths. The screenshots also show the calendar, the €950 monthly asking price with mandatory charges, open-ended wording, a qualifying match, a full legacy long title and navigation from a listing to the member profile and back. The local browser used fixture coordinates and two sample JPEGs through the normal publishing and editing endpoints. A taskbar hydration warning was traced to initial pathname-dependent active-tab markup. The active state now resolves after mounting, and the long-title navigation rerun produced no hydration warning. [View the 36 fresh captures](http://127.0.0.1:4001/availability-pricing-review/index.html#final-readiness).

### Implemented but not fully verified

- The automated matrix covers representative combinations and eligibility boundaries. It does not establish parity for every browser filter override, neighbourhood preference or case at the geographic radius boundary. The Offer detail still treats stated neighbourhood preferences as advisory fit information. An explicitly narrowed marketplace view may show a smaller set. The open-ended discovery list is scoped to homes with ongoing availability. A finite offer that can cover a search's minimum stays a possible fit on the individual comparison, with its finite limit shown.
- The delivery worker passed controlled local tests. No dedicated Telegram test bot or test chat is configured in the local preview, so Telegram's actual receipt and rendering were not verified. Nothing was sent to real members or the community.

### Remaining staging acceptance checks

- Use an isolated test bot and expressly allowlisted test recipients to confirm a real Telegram instant match and digest, verify receipt and verify the link and return path on mobile. Do not use the production bot or community chat.
- Review whether the existing neighbourhood advisory and marketplace filter overrides need identical ranking at acceptance. The core confirmed-versus-provisional and budget checks passed locally, but the wider parity cases above are still open.

### Historical data and V1.1

The read-only local recheck found **eight** multi-period synthetic searches, **eight** with overlap and **zero** with touching periods. This shows how the records are shaped, not what members intended. Historical wording did not distinguish alternatives from separate stays. The existing matcher still evaluates saved windows independently without adding overlapping nights. No stored period was changed and no backfill ran. Before reclassifying a legacy post, show its saved windows to the member and ask them to confirm whether the windows are alternatives or separate needs.

Manual home swaps remain available. Automated reciprocal matching for open-ended swaps is deferred as a potential V1.1 enhancement. Recurring 14-day reconfirmation stays disabled. Finite expiry and existing manual actions remain in place.


## Final location and filter acceptance checks

### Verified locally

- Preferred neighbourhoods are advisory in city-wide and radius searches. A listing in any preferred district can qualify, an outside listing remains visible as an alternative and an unspecified district cannot qualify as a confirmed district match. Explore, both listing detail comparisons and the Telegram worker use the same classification. Controlled Telegram tests exercise both unknown and outside districts before confirming a listing in one of two preferred districts. Only an explicitly selected Explore district is mandatory. A legacy address label does not substitute for an unspecified district in that filter. The listing remains discoverable in a city-wide search.
- Explore applies current browsing criteria separately from the published preferences. The date control detaches from the saved schedule when dates change and removes a total budget tied to the old dates. The budget control updates the active comparison and the advanced form retains the selected radius, destination and swap state while applying the current home type and district. Reset clears the saved comparison, budget, radius and extra criteria while retaining the selected location. Matched results identify when the current filters differ from the saved search.
- The dated SQL search and the app use the WGS84 mean-radius spherical model and the same inclusive boundary tolerance of 0.00001 m. The database and in-app checks cover points 0.1 m inside, at and 0.1 m outside a 25 km radius. App tests also exclude missing or invalid coordinates and verify how the surrounding area changes between 25 km and 50 km. Published offer geography is required by the database schema. Filtering uses the existing public location model and continues to return approximate pins.
- Type checking passed. All **758 regression tests across 109 files** and **187 PostgreSQL/PostGIS tests across 31 files** passed. The separate parity suite passed **408 comparisons**, including twelve new checks for the radius boundary, missing coordinates, explicitly selected districts and Berlin with and without surrounding towns.

Chrome passed at **1440 px and 390 px** for the saved-search neighbourhood explanations, an overridden budget, the 50 km radius, radius plus swaps, mandatory district plus home type, reset and explicit date changes. A database read after both passes confirmed that the published search retained its dates, budget, room type and two preferred districts. Early browser attempts interacted with native match disclosures before hydration or targeted the label rather than the filter control. The final rerun waited for the page to finish loading, used the dialog controls and passed at both widths. [View the 14 new review screenshots](http://127.0.0.1:4001/availability-pricing-review/index.html#matching-gaps).

### Live Telegram blocker

The local preview has Telegram switched off. No dedicated test bot token is configured and no approved test chat ID or recipient connected to that bot was supplied. The existing PostgreSQL tests use the real delivery code with an intercepted transport and synthetic recipients. These prove classification, formatting, duplicate prevention and retry behaviour in a controlled environment. They do not prove Telegram receipt or link rendering in a real test chat. For staging acceptance, configure an isolated test bot in a non-production environment, have the synthetic recipient start it, confirm the approved chat ID and then run the receipt, formatting, mobile link and retry checks. No live messages were sent.

### Historical decisions and deferred work

The eight local synthetic multi-period searches all have overlapping windows. Neither their stored shape nor the historical form wording determines whether those windows were alternatives or separate needs. Existing matching still tests them independently without adding overlapping nights. No stored period was reinterpreted, migrated or backfilled. If earlier posts must be reclassified, obtain a product decision, ask the relevant members to confirm the intended meaning and review any data migration before rollout. This is separate from releasing the current behaviour.

Recurring 14-day reconfirmation stays disabled. Automatic reciprocal matching for open-ended home swaps is deferred to V1.1. Manual swaps and original listing currencies are preserved. Missing or stale rates still prevent an exact affordability match.
