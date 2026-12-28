# SimbaCasa V1.0 staging preflight

## Home sharing experiences in My Posts

Experience cards use the existing participant arrangements and detail links. They show the listing cover when available, recorded date ranges and the other member's sticker where the viewer can see member details. The existing status rules and review workflow still apply. The handover guide stays below the cards and links to the existing guide section.

The card preview passed at 320, 390 and 1440 px, including expansion, photo rendering, wrapped titles and guide placement. Type checking and 12 targeted regressions passed. A disposable PostgreSQL adapter verified the summary query with participant, outsider, cancelled, hidden and missing-listing cases. The native database suite requires a configured test database.

## Profile personalisation after activation

The completed activation screen offers two optional paths. **Personalise your profile** opens the existing editor and **Explore SimbaCasa** goes directly to Explore. The existing approval, contribution and activation checks still determine when this screen appears.

The profile editor keeps its live sticker and expandable question cards. **About you** uses the original lion sprite in a short scene with a picture, book and plant, with a static frame for reduced motion. The optional profile fields remain separate from admission answers and links. The application database regression covers that separation for both the selected answer and the optional application link.

Local browser checks covered the two activation layouts at 320 and 1440 px, the profile fields and edits across tabs. Native iOS and reduced-motion device acceptance remain open.

## Latest staging integration

The staging integration combines Ezequiel’s staging baseline `f6341dc` with release candidate `a225f88`. It includes the compact mobile membership layout, direct support contact, shared typography, mutual-consent invitation connections, contextual membership and annual contribution consent, and English/German Stripe Checkout branding.

Type checking, all 801 regression tests, and both matching parity checks passed on the combined tree. A fresh disposable PostGIS-compatible database accepted the migration sequence through 0089. This merge adds no migrations or changes to the hosted build hook. Earlier sections below record the work leading up to this integration.

Hosted acceptance remains with Ezequiel. Verify the staging deployment and hosted database ledger, then review synthetic account journeys and Stripe test-mode Checkout. Use the existing staging provider configuration and keep production out of this acceptance pass.


**Code candidate ready for joint review. Staging acceptance and deployment remain gated.** The application audited in this pass is [`7c3ec31db7476c6f1fe09efa9d1eca8fbbb8e8cb`](https://github.com/simbacasa/app/commit/7c3ec31db7476c6f1fe09efa9d1eca8fbbb8e8cb). This audit updates the handover only. [Draft PR #7](https://github.com/simbacasa/app/pull/7) tracks the release branch tip. Remote staging was verified at `235b32b0bb87b42e79dc707c2cfad0be813e8fbb` and the proposed target remains [SimbaCasa staging](https://staging.simbacasa.com).

No hosted database, deployment, live billing or real notification settings were changed.

**Changed 23 Dec 2026 (Ezequiel's decision):** staging works like production for every tester, as agreed on 19 Dec. Where this page asks for the settings below, they no longer exist and this paragraph replaces it:

- Email goes to any address through the normal provider settings. `STAGING_EMAIL_DELIVERY`, `STAGING_MEMBERSHIP_EMAIL_FROM`, `STAGING_ZEPTOMAIL_SEND_TOKEN` and `STAGING_RESEND_API_KEY` are gone, and hosted staging does not read `STAGING_TRANSACTIONAL_EMAIL_RECIPIENTS`.
- Telegram uses the staging bot without a chat list. `STAGING_TELEGRAM_DELIVERY`, `STAGING_TELEGRAM_BOT_ID` and `STAGING_TELEGRAM_ALLOWED_CHAT_IDS` are gone. A staging build that has the production bot still sends nothing.
- Every staging account can test the identity check.
- The daily job runs without `STAGING_CRON_ENABLED`. It still needs `CRON_SECRET`.
- Search alerts work on hosted sites without any setting.

## Code review branch

`release/v1.0-candidate` is for GitHub review. Its Vercel Git configuration disables automatic deployment for the branch. If a hosted build is started anyway, the build hook rejects the branch before database access or the application build. The staging pull request must stay unmerged until the hosted prerequisites below are verified.

## What changed since staging

| Workstream | Included in [draft PR #7](https://github.com/simbacasa/app/pull/7) |
| --- | --- |
| Homepage, About and membership | Approved editorial artwork, copy and spacing, shared footer, balanced homepage principles, compact action dialogs and the contribution-jar membership page. |
| Explore and NoticeGlobe | Destination-based discovery, accessible overlapping-pin menu, geographical scopes, compact Explore controls and home swap quick filter. All 35 approved home illustrations and named fictional characters remain. Imagined cards use the shared stickers and carry explicit editorial labels. |
| Listing spreads and publishing | Distinct Home Offer and Home Search Magazine Spreads, independent listing and profile links, consistent contact sections, photo upload, crop, ordering and cover selection, and editorial review for manual and AI-assisted posting. |
| Profiles | One sticker in compact, medium and full sizes, six solid frame colours, seven beige-backed lions, and persistent choices. Member Profile and My Profile share a content-sized introduction with a compact mobile identity layout and a narrower desktop panel for sparse profiles. The optional profile section and editor tab use “The little things.” The editor counts visible characters and validates edits at 16 for display names, 600 for introductions and 200 for each optional answer. Existing longer values and profile photos are preserved. |
| Availability, pricing and matching | Finite and alternative periods, flexible and open-ended searches and offers, continuous-stay matching, mandatory accommodation costs excluding refundable deposits, original listing currencies, cross-currency budgets and stale-rate handling. |
| Membership, onboarding and My Posts | Existing verification, contact and publishing permissions, lifecycle actions and finite expiration. Notification eligibility and retries retain their existing rules. Open-ended posts stay active while otherwise eligible. |
| Staging infrastructure | Guarded migrations, isolated outbound configuration, provider permissions and a disabled-by-default staging daily job. |

The final UI uses signature teal for primary actions, pastel blue for Home Offer selections and warm apricot for Home Seeker selections. The shared stickers use proportional portraits and compact name strips. Imagined cards use “A little daydream.” and stay outside results and delivery. The Home Sharing Guide uses the approved trust icons, role cards and optional checklist. House Rules principle 5 uses the approved “Build trust together.” wording. Mandatory Home Offer photographs and the approved annual Checkout amounts take precedence over older preview variants.

## Local fixes and evidence

- The profile editor and onboarding accept the same seven approved lion IDs in every runtime. The production-mode profile API regression test saves each ID and reads it back through an independent PostgreSQL connection. Existing photo handling, default portrait behaviour and sticker preferences are preserved.
- The hosted staging build hook applies through 0090, each step only after its approval setting. The application requires 0090. The fresh and upgrade rehearsals below verify the split execution path on a disposable target.
- Hosted staging account, transactional, support and billing email requires a staging sender, a dedicated provider credential, an explicit allowlist and an opt-in. The mail transport and billing queue use the same recipient rules. Reserved placeholder addresses are excluded. Outside hosted staging the existing delivery policy still applies.
- All Telegram Bot API calls, including match notices and scheduled retries, share the staging bot and chat checks. A request to an unlisted chat or to manage an unlisted user is blocked before contacting Telegram. The known production bot is refused. No live bot or recipient was used in verification.
- Staging Stripe membership calls require sandbox mode and a test key. Live webhook events are refused. Stripe Identity retains restricted test keys and named testers. Didit requires its existing test credentials and explicit staging tester IDs. The staging daily job stays off until explicitly enabled. Recurring availability reconfirmation stays disabled.
- The clean candidate excludes local screenshots and galleries, synthetic data, environment files, development-only experiments and handoff packages.

## Final mobile refinements

The mobile publishing entry and Home Offer description start shorter. The description expands where supported and retains scrollable editing for longer text. Legal links wrap within both legal pages. The mobile photo editor keeps Save and Cancel in a separate footer below the scroll area, with the original desktop placement preserved. No schema change is required.

- Locally verified at 320, 375, 390, 430 and 1440 px. At 320 px the manual publishing action is wholly visible in the tested offer entry, legal pages have zero horizontal overflow and photo Save sits outside the scrolling content. The synthetic photo reorder reached the normal save route successfully.
- The local Home Offer publication used a bundled JPEG and a local storage fixture. The app ran normal image validation and publication against the disposable database. On hosted staging, verify a real upload and crop, replacement and reordering, a failed upload and retry, and the final Save action on a physical iPhone with the keyboard open and closed.
- The contribution layouts were captured without contacting a payment provider. In the local annual form, consent started unchecked, changed amounts required fresh consent for the new amount and €29 was rejected as a custom contribution. The optional publishing sharing checkbox also started unchecked and could be toggled and cleared. Hosted acceptance still covers the isolated Stripe checkout handoff, return and cancellation with test accounts, and the private contact handoff with an authorised test recipient. No real messages or payments were sent.
- Further changes to the review headers or the annual contribution composition remain subject to visual approval.

The shared Home Offer uploader now uses a compact desktop photo drop area and dedicated touch gallery and camera actions. It uses the existing photo processing, draft and edit routes. The mandatory photo, 12-photo limit and 20 MB source limit still apply. Local Chromium checks covered 320, 375, 390, 430, 768 and 1440 px, keyboard reordering, cover framing and the visible mobile Save action. Hosted acceptance covers successful transfers to staging photo storage and native file and camera handling on supported devices. No application migration is required.

### Search Alerts for edited Home Offers

The listing editor requests instant matching after a saved edit advances the existing match revision. Scheduled summaries use the same revision and delivery history. Cosmetic-only edits leave the match revision alone. The isolated local database suite covered older offers becoming eligible on price or dates, duplicate processing, opt-out and daily delivery with simulated providers. Hosted verification tracks the retained Hamburg search #6 and offer #53 separately from local results.

## Final V1.0 typography

The approved shared hierarchy uses Fraunces for editorial headings, VT323 for retro window titles and controls and Inter for reading and form text. The shared roles and exceptions for artwork and editorial compositions are recorded in [BRAND-AND-UI.md](brand/v6/BRAND-AND-UI.md#typography).

- Type checking and all 790 regression tests across 117 files passed on a clean copy of the approved typography changes.
- A verified synthetic member loaded the mobile homepage and Explore at 320 and 390 px. The homepage artwork rendered, two bundled listing photographs decoded in Explore and neither page had horizontal overflow. Existing artwork assets and responsive layout structure were retained.
- The typography changes require no migrations, provider configuration or changes to publishing permissions. Include the same visual checks on a physical phone during joint staging acceptance. Further design changes can follow staging and pilot feedback.

## Invitation connections

The approved profile section uses compact, clickable stickers for inviters and invitees and is hidden when there are no mutually visible connections. Members can manage their consent under Account settings → Privacy → Invitation connections. The invitation explains that profile visibility is optional. Existing consent records and the separate invitation-history privacy setting are preserved.

Local browser checks covered zero, one and several connections at 320, 390 and 1440 px, consent withdrawal, signed-out access and the public shared-post preview. The database regression covers mutual consent, attribution, restricted viewers and withdrawal. No migration or hosted configuration change is needed.

## Integrated baseline verification

| Check | Result |
| --- | --- |
| Complete regression suite | 780 passed across 114 files. |
| PostgreSQL/PostGIS integration | 206 passed across 36 files on PostgreSQL 17.12 and PostGIS 3.5.6. |
| SQL/TypeScript matching parity | Two passed, including 396 offer/search comparisons plus neighbourhood and radius boundary behaviour on the upgraded schema. |
| Type checking and production build | Passed on the committed source with a disposable database. Next.js compiled and generated 90 static pages using its existing font configuration. The local Node binary ran under Rosetta. |
| Migration rehearsal | Fresh through 0086. Upgrade from the actual staging **Git** baseline through 0074 to 0086. The unapproved staging hook rolled back with an unchanged ledger. With rehearsal-only approvals, the hook applied through 0083, then the local runner applied 0084–0086. Fresh and upgrade schemas and ledgers matched. The existing member row survived and Telegram sharing consent defaulted to false for both post types. Rerunning migrations was a no-op. A separate local restore recovered the 0074 ledger and the synthetic member from the pre-upgrade backup. |
| Release-branch deployment guard | The Vercel Git exclusion was verified. The simulated candidate build hook rejected release-branch execution before database access. |
| Desktop and mobile Chromium | Passed at 390 and 1440 px with signed-out, approved-but-unverified and verified fixtures. Checked gated discovery and public previews, stable real and imagined NoticeGlobe navigation, Explore-to-search prefill, specific/flexible/open-ended search modes, combined Search Alert settings saved across reload and opt-out, mandatory offer photos, interrupted uploads and drafts, owner-only photo editing and contextual editor return, profile and My Posts views, and the Guide’s optional checklist, persistence, reset, downloads and reporting. |
| Annual membership browser flow | Passed at 390 and 1440 px with the €30 default, €20 and €30 tiers, €50/€75/€100 presets, custom and invalid amounts, consent and the intercepted Checkout handoff. Provider calls, delivery and billing stayed simulated. |

The integrated browser run used a disposable copy of synthetic fixtures. A separate [actual Stripe sandbox run](#annual-membership-checkout-handover) subsequently verified the payment lifecycle. A local disk-space interruption stopped the disposable PostgreSQL server. The server recovered after removing this run’s build caches, and the interrupted browser checks passed on rerun. Next.js reported advisory image-loading notices in development. The browser scripts also changed image loading and caret attributes for captures, which accounts for the corresponding development hydration warnings. The production build completed successfully.

Older workstream verification below is historical. The table above is the integrated result for application commit `892de80a544f86c0236293503151e38b688c89ce`. Later application changes have the focused verification recorded below.

## Final local development audit

The audit compared the GitHub candidate and staging heads, local branches, working copies and their indexes, stash references, the preserved NoticeGlobe copy and the temporary source exports used for previews and provider tests. The release candidate contained 35 commits beyond staging before this documentation update. The candidate checkout was clean. No stash entries were found in the inspected repositories.

| Classification | Evidence and release disposition |
| --- | --- |
| Already integrated into V1.0 | The release contains the approved availability, pricing, matching, lifecycle, publishing, profiles, invitation connections, Home Sharing Experiences, sharing and notification work described above. Later release commits include the voluntary joining welcome, reading-first optional Guide checklist, contextual safety links and the final English video cover. The PDFKit, earlier Search and primary local branch tips are in the candidate history. Standalone Telegram, bilingual email and contract PDF branches are parallel snapshots of features carried forward through the integrated staging and release commits. The temporary joining commit is superseded by `b0f28ae`. |
| Approved but not yet integrated | No outstanding approved application change was identified in the inspected code, history and approval record. No application files or migrations were imported. |
| Awaiting approval | The separate stay-feedback and moderation variant changes privacy wording, report handling and feature flags. It remains in the Search working copies. Older membership and wording drafts contain alternate delivery-language, launch-date, renewal and activation rules. The candidate retains the approved English-first communications, zero-cost joining option and annual contribution flow. Legal and hosted delivery approval remain separate from this code audit. |
| Deferred to V1.1 or later | Recurring availability reconfirmation stays disabled. Independent Browse-only alerts and reciprocal open-ended swap matching stay deferred. Historical overlapping search periods require an explicit product decision before any reinterpretation or backfill. |
| Obsolete design iterations | Earlier NoticeGlobe viewport-fit and scroll variants, illustration-only Home Offer publishing, sticker and category-colour alternatives, and the standalone membership and joining previews remain available locally. The approved candidate versions supersede them. The primary checkout’s later joining UI files match the release blobs. The older navigation regression example covers behaviour already exercised in the integrated browser run. |
| Local testing and preview assets | Desktop and mobile comparisons, the safety journey gallery, temporary Guide captures, synthetic post and stay fixtures, seed scripts, sandbox callers and the Stripe loopback adapter remain local. The adapter only changed the isolated sandbox checkout copy. No review galleries, synthetic fixtures, credentials or provider settings were added by this audit. |

The primary checkout remains based on the staging Git commit and was left in place, along with the alternate checkouts, staged changes and unpushed refs. Git could enumerate the indexes and untracked paths of older cloud-backed copies, but its full status scan timed out on some hydrated and placeholder files. Available file checksums and the prior captured source comparison were used alongside commit and path comparisons. The preserved NoticeGlobe directory has a stale Git pointer, so its files were compared as a source export. These limitations apply to historical copies, not the clean release checkout.

### Verification since the integrated baseline

| Application change | Recorded focused verification |
| --- | --- |
| Joining welcome and contribution controls | Desktop and mobile €0, €1, €5 and €12 scenarios, whole-euro limits and both free-joining submissions. Four activation policy tests and type checking passed. Browser submissions were intercepted; the separate actual Stripe sandbox evidence is below. |
| Guide checklist and optional tracking | Browser checks at 320, 375, 390, 430, 768 and 1440 px covered default reading, both roles, expandable guidance, saved progress, reset, downloads and reporting. Type checking and four focused regressions passed. |
| Contextual safety links and publishing privacy | Desktop and mobile checked existing access gates, contact links, both publishing reviews and direct handover expansion while the dates form remained open. Type checking and 43 focused regression tests passed. |
| Final video cover | Desktop and mobile before-and-after captures verified the refined typography at 375, 390 and 1440 px, including simulated Retina densities. The original film still starts with “FIRST, SAY HELLO!”. The release contains the final English poster asset. |

No new full regression, PostgreSQL/PostGIS or production-build run was triggered by this documentation-only audit. The migration inventory and staging plan are unchanged. GitHub reported no deployment records for the audited application revision.

## Acceptance ownership

| State | Owner and next action |
| --- | --- |
| **Implemented and locally verified** | Candidate code, migrations as rehearsed, approved UI and wording, mock delivery safeguards, annual Checkout integration with actual Stripe sandbox payments and the verification table above. |
| **Awaiting hosted technical verification** | Ezequiel verifies Vercel branch and HQ separation, the actual staging database target and ledger, recoverable backup, staged write pause and migration execution through 0086. Then verify stage-only secrets, sandbox Stripe, restricted Didit, Zoho/ZeptoMail or approved email test transport, the isolated Telegram bot, and Google Cloud Identity and HQ access, including authorised HQ users and denied unauthorised users. Confirm the staging jobs remain paused until approved and complete synthetic delivery, retry and provider acceptance. |
| **Awaiting Boris’s approval** | Approve the staging migration window and recovery plan after Ezequiel verifies the target. Confirm the final bilingual membership, tax, invoice, withdrawal and refund wording, the Berlin-time charging start and the legal basis, consent, message wording and opt-out for alerts and public Telegram announcements. Billing or delivery activation requires separate approval. |
| **Deferred** | Recurring 14-day availability reconfirmation remains disabled. Open-ended reciprocal swap matching and independent Browse-only saved searches and alerts are V1.1 candidates. Historical multi-period searches retain their data pending a product decision about overlapping periods. |

Search Alerts and public Telegram announcements are explicitly gated out of Vercel and production in this candidate. Turning on hosted provider variables will not activate them. Ezequiel must agree a separately authorised isolated acceptance path for these two workstreams. For Telegram photo alerts, verify the isolated bot can access the test image URL and that any permitted media send method stays subject to the same test-chat allowlist. Keep normal staging delivery, jobs and real integrations disabled until approved.

## Database verification and approval

1. In Vercel, verify that Git branch `staging` is a Preview environment, separate from the Production Branch. Confirm the staging domains and stage-only environment scope. Keep the staging scheduled workflow disabled during cutover. The deployed staging baseline predates the new delivery safeguards.
2. With the database owner's authorised read-only access, compare Vercel's `DATABASE_URL` target against the provider's staging project and connection record. Confirm the host, database name, role and region via provider metadata. Independently query `current_database()`, PostgreSQL and PostGIS versions and `applied_migrations`. The remote staging Git commit contains migrations through 0074. Compare the actual hosted ledger with that baseline and explain entries applied out of band before proceeding. Record identifiers privately without copying a connection string or its credentials into this report. Use a direct connection suitable for transactional DDL and keep application and migration targets aligned.
3. Snapshot the verified staging database before cutover. Record the restore point and prove it can be restored to an isolated instance. Confirm restoration ownership and downtime. Pause writes for the migration window and capture representative staged finite offers, searches and sticker preferences for comparison afterwards.
4. Obtain explicit approval of the verified target, migration plan, recovery point and write pause. For the authorised staging rollout only, scope `STAGING_SCHEMA_APPROVED_THROUGH=0090`, `STAGING_SHARED_POST_SCHEMA_APPROVED=0082` and `STAGING_CONNECTION_SCHEMA_APPROVED=0083` to the staging branch. The build hook checks the branch, Preview environment, both origins, `HQ_DATABASE_HOST`, `HQ_DATABASE_NAME`, the connected database name and migration ledger. Pending migrations run under one transaction and an advisory lock. The hook stops at the approved number. A lower value, such as 0081, holds back 0084–0090. Remove the approval settings after verifying the ledger and deployment.
5. Check every ledger row and smoke-test both finite and open-ended posts before re-enabling jobs. If DDL fails inside the transaction, verify rollback and investigate before retrying. If 0081 has committed and the build or rollout fails, pause writes and prefer a forward fix. After writes resume, the old app and schema cannot safely be assumed to handle search rows with no checkout. Restore the verified snapshot only with approval and a documented plan for writes after the restore point. Avoid ad hoc destructive schema rollback.

| Migration | Change and preservation |
| --- | --- |
| 0075–0076 | Adds NoticeGlobe destination storage and saved profile sticker preferences. These are absent from the previous staging Git baseline. |
| 0077 | Adds structured recurring mandatory cost fields and matching invalidation. Existing price and cost text remains. |
| 0078 | Adds structured one-time mandatory costs and extends matching invalidation. Existing records remain. |
| 0079 | Adds flexible search duration fields. Historical fixed and multi-period searches retain their stored semantics and rows. |
| 0080 | Adds the first-edition sticker colour sequence and changes the default for new members. Existing member sticker preferences remain. |
| 0081 | Adds an offer's open-ended start and permits search checkout to be empty in open-ended mode. Updates relevant constraints and availability projections. Existing finite periods retain their boundaries. |

## Staging-only configuration handover

Use branch-scoped Preview variables. Keep provider switches off until Boris and Ezequiel have confirmed the isolated accounts and destinations in their dashboards.

| Owner and service | Required settings and checks |
| --- | --- |
| Vercel and database owner | `APP_ENV=staging`, `BETTER_AUTH_URL=https://staging.simbacasa.com`, `HQ_ORIGIN=https://hq-staging.simbacasa.com`, stage-only `DATABASE_URL`, `HQ_DATABASE_HOST` and `HQ_DATABASE_NAME`. Vercel supplies the branch and Preview identifiers. Set the migration approval variable only after the explicit approval above. |
| Email administrator | Use a separate ZeptoMail agent or Resend project and verified staging sender. Set `STAGING_MEMBERSHIP_EMAIL_FROM` and either `STAGING_ZEPTOMAIL_SEND_TOKEN` or `STAGING_RESEND_API_KEY`. Add only authorised test mailboxes to `STAGING_TRANSACTIONAL_EMAIL_RECIPIENTS`, then set `STAGING_EMAIL_DELIVERY=on`. Support mail always goes to hello@simbacasa.com and needs no setting of its own. Existing production provider variables do not enable staging delivery. |
| Telegram administrator | Use a separate test bot and private test group. Set `TELEGRAM=on`, the test `TELEGRAM_BOT_TOKEN`, matching numeric `STAGING_TELEGRAM_BOT_ID`, and `STAGING_TELEGRAM_ALLOWED_CHAT_IDS` containing only approved numeric test group and tester IDs. Set `TELEGRAM_GROUP_ID` and, when needed, `TELEGRAM_LISTINGS_TOPIC_ID` to the test group and topic. Configure the bot's webhook on the staging domain with a separate `TELEGRAM_WEBHOOK_SECRET`. Set `STAGING_TELEGRAM_DELIVERY=on` only after verifying these destinations. If Telegram sign-in is enabled, use the test bot's `TELEGRAM_CLIENT_ID` and `TELEGRAM_CLIENT_SECRET`. |
| Stripe administrator | For checkout, use an isolated Stripe sandbox and set `MEMBERSHIP_PAYMENTS=sandbox`, test `STRIPE_SECRET_KEY`, the sandbox `STRIPE_MEMBERSHIP_PRODUCT` and the sandbox endpoint's `STRIPE_WEBHOOK_SECRET`. Register the endpoint on staging. Confirm test mode for payments, webhooks, receipts and invoices. |
| Identity administrators | If testing Stripe Identity, configure `STRIPE_IDENTITY_SANDBOX_ENABLED`, `STRIPE_IDENTITY_SANDBOX_KEY`, `STRIPE_IDENTITY_SANDBOX_WEBHOOK_SECRET`, `STRIPE_IDENTITY_SANDBOX_SCOPE`, `STRIPE_IDENTITY_SANDBOX_REFERENCE_SECRET` and `STRIPE_IDENTITY_SANDBOX_USER_IDS` for named synthetic testers. If testing Didit, configure `DIDIT_SANDBOX_API_KEY`, `DIDIT_SANDBOX_APPLICATION_ID`, `DIDIT_SANDBOX_WORKFLOW_ID`, `DIDIT_SANDBOX_WEBHOOK_SECRET` and `DIDIT_SANDBOX_USER_IDS` for a test app, workflow and named synthetic testers. Register each sandbox webhook only on the staging domain. |
| Google Cloud Identity and HQ | Confirm the staging OIDC client, issuer and callback under `HQ_ORIGIN`, the expected `HQ_GOOGLE_HOSTED_DOMAIN`, directory account and workload identity provider. Verify the authorised tester and admin mapping, MFA claims and denial for an unauthorised account. Leave `HQ_WRITE_ENABLED`, `HQ_ID_PHOTOS_ENABLED` and safety matching disabled unless explicitly approved for a controlled test. |
| GitHub and Vercel owners | Pause the staging GitHub workflow during cutover and keep the staging app’s `STAGING_CRON_ENABLED` unset. Before enabling jobs, verify the GitHub `STAGING_CRON_SECRET` matches staging-only Vercel `CRON_SECRET`. Once the database and integrations are confirmed, set `STAGING_CRON_ENABLED=1` for the authorised staging run, run the staging workflow once and review the job results. |

## Hosted checks outstanding

Authorised hosted database, Vercel settings and provider dashboards were unavailable from this workspace. The actual staging migration ledger, backup and provider settings therefore remain unverified. Local tests use synthetic fixtures. The annual membership workstream also passed actual Stripe sandbox checks through a loopback webhook listener. After approval and deployment, verify the exact commit in Vercel and smoke-test avatar reloading, both availability modes, staging auth and eligible sandbox checkout and identity flows. Complete controlled Telegram delivery using only the verified test bot, authorised synthetic accounts and a designated test destination. Verify dates, prices, links, duplicate prevention and retries before staging acceptance.


## Shared posts and invitation requests

The public share pages have a dedicated read model for active posts. They do not consume the full marketplace detail records. A separate cover endpoint resolves the first photo by active post ID, returns only a re-encoded image, and sets `no-store`. The current authenticated listing, search and photo routes retain their access rules. Public social metadata uses the same restricted read model.

Migration 0082 adds `shared_post_invitation_requests` after 0081. Each row references one offer or search and its owner. Database uniqueness suppresses duplicate requests per post and normalised email. Deleting a post or owner removes related rows. The migration is additive and does not backfill or change existing members, invitations, posts or photographs. Use the same verified staging target, backup and recovery plan described above. Keep `STAGING_SHARED_POST_SCHEMA_APPROVED` unset until 0082 is approved separately. Then set it to `0082` for the authorised staging rollout only. The existing 0077–0081 approval remains separate.

This flow uses the existing transactional mail transport and allowlist. No additional provider credential is required. To accept a synthetic request on staging, verify the existing staging sender and provider, set `STAGING_EMAIL_DELIVERY=on` only for the controlled run, and include only the synthetic recipient in `STAGING_TRANSACTIONAL_EMAIL_RECIPIENTS`. The owner gets a Telegram message, or an email when Telegram cannot reach them, that leads to the request. Requests also appear in their Invite a friend window. Since migration 0097 people can ask with their Telegram account instead of an email address. An explicit Send invitation action reuses the owner’s personal invitation link and the standard onboarding checks. Requests are checked against active post and owner eligibility. Verification links expire after 24 hours. Verified requests are retained for 30 days, and the daily job removes expired rows. Declining or completing a request immediately clears its note.

Local verification covered 763 regression tests, 192 PostgreSQL/PostGIS tests, type checking and the production build. Browser checks at 320, 390, 768 and 1440 px covered public and member pages, the sharing actions, request confirmation, owner acceptance and the unavailable state. Applicants and identity-unverified members received the public preview and could not read the full details. The local email provider was simulated. The 0082 rehearsal verified refusal without its separate approval, successful application with local approval, and a repeat no-op. The release branch still refuses its Vercel build before database access.

Hosted acceptance should check a WhatsApp and Telegram preview with an authorised test destination, revocation of the live cover endpoint on deactivation, and controlled email verification and invitation acceptance. External messaging services can retain previews they fetched while a post was active. No external service or real mailbox is needed for local verification.

### Branded sharing cards and Stories

Public Open Graph previews render at 1200 × 630 from the existing public post projection. Portrait downloads are 1080 × 1350 and Stories are 1080 × 1920. Editing changes the versioned landscape image URL. A paused, completed, expired or deleted post ceases serving images, including through earlier image URLs. Messaging platforms can retain a cached preview and saved copies cannot be recalled.

Personal artwork is available only through a same-origin owner request for an eligible active Home Search. The server rechecks ownership, uses the current approved portrait, and returns a no-store image. The editor offers the current profile photograph or selected lion if one is available. The public page, public images and metadata always use approved editorial artwork for Home Seekers.

The existing Node.js application renders PNGs with Next.js ImageResponse, Sharp and bundled artwork and typefaces. Verify that the deployment traces the shared fonts, wordmark, editorial illustrations and lion portraits. The route uses existing listing and avatar storage. No migrations, third-party rendering service, provider credentials or scheduled jobs are added. Confirm the canonical hosted origin, R2 delivery, WhatsApp and Telegram link previews, and iOS and Android share sheets during isolated acceptance.

## Invitation connections and Home Sharing Guide review

Phase 1 reuses the saved inviter ID and requires the recorded invitation admission route and completed onboarding. Both accounts must opt in and remain eligible before a connection is shown. Eligible members can see direct incoming and outgoing relationships on member profiles. Revoking visibility hides both views without changing invitation attribution. Pending invitations, public post previews and social metadata carry no connection information.

Migration `0083_invitation_connection_visibility.sql` follows 0082 and depends on the existing `users` table. It adds a per-member opt-in table with no backfill and preserves all historical invitation records. Use the same verified staging target and backup process as the earlier migrations. Set `STAGING_CONNECTION_SCHEMA_APPROVED=0083` only after separate hosted approval. Confirm the ledger records 0083 before route smoke tests. If the application must be rolled back, restore the previous application revision and retain the additive table and any saved consent. No new provider credentials are needed.

The approved Home Sharing Guide uses the existing Contact & Reports flow. The film, interactive checklists, downloadable handover record and existing reporting entry points remain available.

## Stay review design approval

The approved review screens use the shared profile stickers. Published reflections and recommendations use the full content width on phones, with the sticker alongside the stay context and date. Tablet and desktop retain the side-by-side layout. Review visibility, eligibility, timing, moderation and private feedback rules are unchanged.

This refinement adds no database migration or provider configuration. It uses the existing home-sharing arrangement schema from `0053_home_sharing_arrangements.sql` and existing profile sticker preferences. During hosted acceptance, verify that the staging ledger already includes the arrangement migration. The feature is always on. Use authorised synthetic host and guest accounts to check both submission directions, private answers, publication after both submissions or the deadline, reviewer profile links and the separate confidential feedback flow. Keep existing scheduled job and outbound delivery restrictions in place.

## NoticeGlobe and Home Seeker Search Alerts

The approved desktop NoticeGlobe places the Home Offer member beneath the 4:3 photograph. The same arrangement is used at phone widths with the compact sticker and single public name. Home Seeker and imagined card compositions remain distinct. The window reserves room for the longest card and marketplace link in the carousel. This layout requires no database migration.

Search Alerts belong to published Home Seeker posts, start off and require explicit opt-in. One frequency applies to one or both authorised channels. My Posts shows the saved choices, removing the last channel switches alerts off and delivery is deduplicated separately for each channel. Explore can prefill a Home Seeker draft from compatible filters. It does not publish or opt the member into alerts. Independent saved searches and Browse-only alerts are deferred to V1.1.

The candidate includes 0084 for alert preferences and delivery history, 0085 for optional public Telegram announcements and 0086 for selecting both alert channels. Apply them in numerical order on the verified staging target. The hosted hook applies them once `STAGING_SCHEMA_APPROVED_THROUGH` covers them. Rehearse recovery and verify the resulting ledger before the candidate application starts on staging.

The approved cream email and Telegram alert templates are unchanged. Keep delivery disabled in hosted environments. Obtain legal approval for opt-in, message content and opt-out. Hosted alert delivery also requires a separately approved test-only path, the isolated provider settings and allowlists above, and provider-accessible test image URLs for Telegram. Confirm opt-out, eligibility, duplicate prevention, retries and working links with synthetic recipients. Production delivery remains off.

### Candidate verification

- 772 automated regression tests and 196 PostgreSQL/PostGIS integration tests passed. The PostgreSQL run applied the candidate migrations to a fresh local database. Search Alert integration uses simulated providers.
- Type checking and the production build passed. Next.js fetched the Google Fonts during compilation. The successful build used a disposable local database for prerendering.
- The live Berlin preview passed at 320, 390, 768 and 1440 px with three Home Offer slides, an imagined offer and Home Seekers. The carousel retained its window height and the signed-out preview preserved the member access gate.

### Final settings and profile refinements

Search Alert settings open the existing Telegram sign-in and authorisation flow in a separate tab so the current draft stays open. After returning, the settings recheck the account's existing Telegram authorisation. Members must still select a channel and save their preference. No provider settings, worker permissions or migrations changed.

Explore transfers compatible preferences, including existing neighbourhood and occupancy fields, into the editable Home Seeker draft. A map-only radius or a surroundings-only result set is not a stored Home Seeker setting. Independent saved searches and Browse-only alerts remain deferred to V1.1.

Member profiles accept an optional personal website or social profile. The server projects the URL solely for eligible community viewers. The website preview is not part of shared post or social metadata. The annual contribution picker was reviewed separately before the Checkout integration described below.

The final settings and profile update passed 54 targeted regression tests, 11 PostgreSQL tests, type checking and the production build. Live Telegram authorisation and provider delivery still require the isolated hosted acceptance path described above.

## Final approved consolidation

This update builds on `79bccd2` in [draft PR #7](https://github.com/simbacasa/app/pull/7). It brings in the approved Member Profile and My Profile layouts, My Posts, owner-only photo editing, contextual editor return, and illustrated Home Offers. The fallback uses city artwork or the general illustration when a city has none, with “Illustrated for now. No photo yet.” It is derived from the absence of uploaded photos. No historical photo rows are rewritten. Publishing or reactivating a Home Offer requires an uploaded property photograph. The photo editor keeps the last photograph on a published offer until it is replaced. Unfinished Home Offer drafts can be saved without photographs in the current browser tab. No schema migration is required for this policy.

Optional public Telegram announcements use the existing sharing preview and public listing permission checks. Consent defaults to off. This path remains unavailable on hosted deployments and can send only from an explicitly configured isolated local environment with the authorised test bot, chat, topic and non-SimbaCasa HTTPS preview origin. The public announcement settings are separate from Home Seeker Search Alerts and daily summaries. Hosted activation requires separate legal, technical and delivery approval. Test consent withdrawal, editing, unpublishing, retries and all public preview fields before activation.

The approved annual contribution picker now feeds the existing recurring Checkout flow. The development-only design reference remains available for review without a Checkout action.

| Migration | Purpose and dependency |
| --- | --- |
| 0077–0081 | Mandatory costs, flexible searches, sticker defaults and open-ended availability. Follow the earlier staged backup and recovery plan. |
| 0082–0083 | Public invitation requests and mutual connection visibility. Require the existing separate staging approvals. |
| 0084 | Search Alert settings and delivery history. Requires the existing post tables. |
| 0085 | Adds `share_on_telegram` with a false default to offers and searches. Historical posts remain opted out. Requires the existing offer and search tables. |
| 0086 | Allows multiple Search Alert channels and depends on 0084. It does not depend on 0085. |
| 0087 | Public sharing opt-in for posts, off by default. |
| 0088 | Adds the "already taken or no reply" report reason. |
| 0089 | Record of each Search Alert choice: time, channel and wording. Requires `users`. |
| 0090 | Searches that an edited home newly fits, so alerts go out for real changes only. Requires `housing_requests` and `listings`. |

If an existing ledger already includes 0086, verify the recorded 0084 schema before applying the missing additive 0085. Earlier review databases may have schema changes with incomplete ledger entries. Resolve any such discrepancy before touching staging. For application rollback, retain the additive columns and saved preferences. Hosted migrations and configuration remain unverified.

### Verification of the final approved additions

- Fresh PostgreSQL/PostGIS migration through 0086 passed. The upgrade from the previous candidate added only 0085, verified false non-null consent defaults on both tables, and cleanly reran.
- All 774 regression tests passed across 114 files on rerun with a longer command-line timeout. The earlier run timed out on a seasonal NoticeGlobe test while multiple suites were running. No repository timeout changed. PostgreSQL/PostGIS integration passed 200 tests across 36 files. Both matching parity tests passed.
- Type checking and the production build passed using disposable local configuration. The build reported that the local Node.js runs under Rosetta.
- Live browser checks at 390 and 1440 px passed for profiles, My Posts, editor return, owner-only photo controls, public illustration disclosure, membership contribution choices and both Telegram opt-in previews. The mobile cover-order check saved, reloaded and restored the synthetic listing, and confirmed rejection for a non-owner. A synthetic owner initially lacked publication entitlement and was correctly denied.
- Telegram tests used a mock provider. No live or hosted delivery was attempted. Every home and search is posted to `TELEGRAM_GROUP_ID`, in the topic from `TELEGRAM_TOPICS` or `TELEGRAM_LISTINGS_TOPIC_ID`.

Older worktree experiments and local preview material remain outside the candidate. The annual Checkout implementation is included for sandbox acceptance. Live billing, recurring reconfirmation and hosted Telegram announcements remain inactive.

## Annual membership Checkout handover

New memberships use the approved annual picker. Happy Roar is €20 and Mighty Roar is €30, initially selected. Supporter Roar begins at €50 and offers €50, €75, €100 or a custom whole-euro annual amount from €30. The server validates the selected option and amount independently of the picker. All amounts feed the existing sandbox recurring EUR price and Checkout flow. One-time joining and community support remain separate. Existing subscriptions, historical contract snapshots and the six-week launch logic remain in place. No database migration or live Stripe price change is required.

The paid invoice remains the source of the granted term and billed amount. The same stored amount feeds membership records and the bilingual contract confirmation and PDF. Renewal reminders, payment recovery, ordinary cancellation, withdrawal and refund communications keep their existing invoice and membership data. No contract terms version or renewal, refund, tax or activation policy changed.

### Actual sandbox verification

The existing authenticated Stripe CLI reached the test-only SimbaCasa membership and community joining products. The candidate ran on a disposable local database with synthetic members and reserved example addresses. A temporary loopback transport adapter relayed the SDK’s Stripe API requests through the authenticated CLI and restricted webhook forwarding to the test run. The temporary adapter, synthetic identities, signing secret and provider identifiers are excluded from the release branch. The candidate’s payment, validation, webhook, contract and entitlement code was unchanged.

| Scenario | Actual Stripe sandbox result |
| --- | --- |
| Happy Roar €20 and Mighty Roar €30 | Both hosted Checkouts showed the correct EUR annual total, charged the sandbox test card, paid the expected invoice and started one active annual subscription. |
| Supporter Roar €50, €75, €100 and custom €67 | All four hosted Checkouts paid the correct EUR amount. The price on each subscription had a one-year interval and inclusive tax. |
| Activation and confirmation | Stripe CLI forwarded actual signed `checkout.session.completed` and `invoice.paid` events. Each first invoice created exactly one local paid term and one stored contract confirmation. All six authenticated PDFs downloaded. Local contract email delivery stayed off. A request with an invalid webhook signature was rejected. |
| Failed Checkout | Stripe’s decline test card was refused. The session stayed unpaid and the app issued no membership term or contract. |
| Renewal, failure and recovery | An actual Stripe test clock on the app-created €20 membership advanced one year. Its distinct renewal invoice added exactly one local annual term. The following renewal declined, set the local grace period and added no unpaid term. Recovering the same invoice cleared grace and created one paid term. A separate €30 Stripe clock fixture also exercised renewal, decline, recovery and cancellation at term end. |
| Cancellation | The app scheduled cancellation on the synthetic paid subscription at the Stripe term boundary. The current term and contract remained available. |
| Legacy subscriptions | A separately created synthetic €10 monthly Stripe subscription retained its price, term and cancellation state when the app refused a duplicate annual Checkout. No previously existing subscription was changed. |
| Joining contribution | The app created a separate €5 EUR one-time Checkout on the existing joining product. It had no recurring price or subscription. The signed webhook activated the synthetic community account. The member had no annual billing record, publishing term or membership contract after payment. |

### Local checks without provider delivery

- The application rejected an amount below the custom minimum, a fractional contribution, a monthly interval for new membership, a mismatched fixed tier and missing consent before opening Checkout.
- **124 focused regression tests and 41 PostgreSQL integration tests passed.** They include launch waivers and paid-post protection for both listing types, historical terms, signing and payment state, invoice and refund documents, joining and voluntary support.
- The development-only Support SimbaCasa journey remained an explicitly simulated one-time payment. It made no Stripe request and created no membership. The six-week launch rules and protected launch listings were verified using local database fixtures.
- Contract payloads and PDFs were verified locally. Email delivery was disabled, so the run did not verify email as received by an inbox.

### Contextual membership acceptance

The Membership gallery is visually approved. The English and German review covers all eight account states, payment in progress and an existing member’s contribution change. The picker starts at the current amount, clears consent after changes and shows the new recurring amount and date before saving.

- **Fresh Stripe sandbox Checkout:** Both a standard €20 annual Checkout and a €30 card-only diagnostic Checkout used EUR and a one-year recurring interval. Fictional members paid with Stripe’s test card after explicitly accepting the recurring terms. The local app processed Stripe-signed Checkout and invoice events and recorded one active subscription, one paid period and one contract for each. The authenticated contract PDFs downloaded.
- **Duplicate and invalid deliveries:** Each original Stripe-signed paid invoice was delivered twice more to the normal app webhook. The paid period, contract snapshot, renewal date and stored event rows stayed unchanged. Invalid signatures returned HTTP 400.
- **Contribution at renewal:** The app rejected missing or stale consent and booked a €50 next-renewal phase for the newly paid €20 subscription. The original amount, paid term, contract snapshot and PDF, invoice and renewal date were preserved. No immediate charge, proration or duplicate subscription occurred. An earlier synthetic clock run also verified increases, decreases, repeated changes, cancellation, reactivation, a €42 renewal, a failed renewal and recovery on the original invoice.
- **Card-form investigation:** Stripe included Card in the original unpaid sessions, but the Stripe-hosted payment frame stayed blank in the standalone Chrome test runs. In the in-app browser, the card-only diagnostic rendered, and the unmodified default session rendered the fields after selecting Card. The precise Chrome frame failure was not established. The card-only setting was diagnostic and is excluded from the release. No Stripe Dashboard settings were changed.
- **Local checks:** Type checking and 790 regression tests passed. The 28 database integration tests use mocked Stripe and cover consent, repeated changes, paid periods and lifecycle behaviour. The local gallery passed 50 English and German layout and state checks. No schema migration is required.
- **Hosted acceptance:** Ezequiel still needs to verify the staging test key, product, endpoint signing secret and return URL on the deployed candidate, then run standard Checkout in a regular browser and confirm signed delivery and replay at the staging endpoint. Use authorised synthetic recipients for any confirmation email or receipt delivery checks. The local replay used a temporary authenticated Stripe CLI transport and did not verify hosted delivery. Live billing and deployments stayed off.

### Checkout branding acceptance

New annual Checkout sessions show SimbaCasa as the session display name and use the existing SimbaCasa Roaring Membership product. Stripe displayed the monthly equivalent alongside the annual price in the English sandbox session. Checkout adds a localized line beside the submit button with the actual annual amount. The hosted sandbox displayed the English €20 and German €42 examples. The sandbox customer portal displayed the same product name and retained Space Time Studios UG as the business name. New annual confirmations include the product name. Contract histories and the registered business name on legal documents and invoices are preserved.

The change was verified against a local copy of the staging source and by inspecting real unpaid Stripe sandbox Checkout sessions and the synthetic customer portal. Hosted staging still needs to open a fresh English and German Checkout from the deployed app, check the header and annual line, and confirm the registered business name on an invoice. No Stripe account-wide settings, migrations or live billing changes are needed for this patch.

### Hosted acceptance and remaining approvals

Ezequiel still needs to confirm branch-scoped `MEMBERSHIP_PAYMENTS=sandbox`, the test `STRIPE_SECRET_KEY`, `STRIPE_MEMBERSHIP_PRODUCT`, the hosted endpoint’s `STRIPE_WEBHOOK_SECRET`, the expected sandbox account, and eligible EUR prices or price-creation permissions. Exercise the hosted callback and webhook retry path, verify receipt and confirmation delivery to allowlisted synthetic inboxes, and confirm any hosted withdrawal and refund checks. The local Stripe CLI listener and its signing secret are separate from the hosted endpoint.

Boris should confirm the final bilingual contract, tax and invoice wording, voluntary joining and support disclosures, withdrawal and refund policy, and the approved Berlin-time charging start date. Ezequiel owns the staging-only configuration and provider reconciliation. Keep live billing and real notifications disabled until legal and hosted acceptance are complete. [Stripe Billing test guidance](https://docs.stripe.com/billing/testing).

## Owners and feature freeze

- **Boris:** Confirm the review scope and approve the staging migration window only after Ezequiel identifies the isolated target, verifies its ledger, shares the restore rehearsal result and confirms the scheduled job pause.
- **Ezequiel:** Review PR #7. Verify Vercel branch mapping, the staging database, and provider credentials, allowlists and webhook destinations using dashboard access. Keep the candidate unmerged and staging delivery and scheduled jobs off until the checks above are documented. Use only synthetic accounts and destinations for acceptance.
- **After approval:** Apply the migration plan to the verified staging target, verify the deployed SHA in Vercel, smoke-test the staged app and complete controlled Stripe, Didit, Zoho and Telegram checks. Verify daily-job and retry behaviour before enabling schedules.
- **Deferred:** Recurring 14-day reconfirmation stays disabled. Reciprocal matching for open-ended home swaps is deferred to V1.1. Historical multi-period search data remains unchanged pending a product decision about overlapping periods. The workstream is under feature freeze after code review delivery, with subsequent work focused on acceptance defects.

## Publishing public-link permission

Migration 0087 adds default-off public-link permissions for Home Offers and Home Searches without backfilling existing posts. The signed-out NoticeGlobe remains separate from the shared preview. Apply 0087 to the verified staging database before running code that reads the new columns and verify opt-in, withdrawal and existing post access in staging acceptance. Hosted migration approval remains required.

## Accommodation capacity icon

Home Offers use a bed-and-person icon for accommodation capacity. The people icon identifies existing household members and Home Search party size. This update has no schema dependencies and does not change posting or search behaviour.

### Transactional email rendering

The received Outlook Hamburg alert referenced a missing production panorama. Its staging asset was publicly accessible. Staging now generates artwork links against its own public host. Automated coverage exercises subject branding, Search Alert copy and imagery. Confirm fresh Zoho delivery and render the updated emails in Outlook, Apple Mail and Gmail as separate hosted acceptance checks. No Zoho configuration change is required for the missing URL.

### Annual membership Checkout layout

Finn’s existing €20 Stripe Sandbox checkout returned to SimbaCasa with an active annual membership and a renewal date of 23 December 2027. The contract confirmation download worked. The hosted English and German Sandbox previews showed the annual total, renewal and cancellation disclosure, required terms checkbox and explicit payment buttons. The two preview sessions were left unpaid. Stripe also displays its monthly equivalent, labelled as billed annually.

The staging membership picker now shows the selected amount and annual disclosure immediately above Continue to checkout. The required acceptance remains on Stripe and is checked server-side before activation. A stale open session is replaced if its disclosure or required terms setting differs. The publishing draft handoff is unchanged.

### Final Zoho email acceptance

- **Template source.** GitHub owns subjects, HTML, plain text and approved static artwork. The Zoho staging test composer was used for delivery checks with synthetic output from the GitHub renderer. The existing production, staging and development agents and provider settings were preserved. No Zoho templates were created or edited.
- **Received mail.** All four staging-agent test messages reached the controlled SimbaCasa mailbox and were opened in Outlook for Mac: application approval, email confirmation, membership confirmation and the Hamburg Search Alert. Updated subjects and primary action labels were visible. For Hamburg, Outlook kept the dates, total and action readable with external images blocked, then displayed the approved panorama on per-message download. Outlook light and dark reading modes were exercised. Zoho webmail provided the received Hamburg message source. The composer accepts rich HTML and may change its markup or MIME, so these checks do not replace fresh application-triggered messages. A fifth test, the Hamburg alert, reached the previously approved iCloud inbox and was opened in Apple Mail for macOS. Zoho delivery logs marked all five test messages delivered. Native mobile and Gmail rendering are still open.
- **Authentication.** The delivered Hamburg message showed SPF, DKIM and DMARC passing in Zoho Mail. The visible From and DKIM signing domain were simbacasa.com, with the envelope sender under bounce-zem.simbacasa.com. Public DNS exposed the DKIM selector, the verified Zoho bounce CNAME and DMARC monitoring policy `p=none`. The received iCloud copy independently passed SPF, DKIM and DMARC. iCloud skipped BIMI with the monitoring-only DMARC policy.
- **Artwork launch gate.** Anonymous GET checks covered all 45 PNG email assets. Staging returned 45 images. Production returned nine images and 36 HTTP 404 responses, all for Search Alert panoramas. Both candidate branches contain the assets. Before enabling production email sends, rerun the production URL check on the approved launch build and require 45 valid PNG responses. Keep the existing PNG illustrations.
- **Retries and HQ.** All 41 local membership, support and Search Alert integration tests passed. They cover ordinary throttling, delayed retry, replay deduplication and holding ambiguous outcomes for review. The transport does not explicitly classify Zoho-specific exhausted or expired credit and daily-cap errors. A rejection outside the handled HTTP status codes can wait in manual review without automatic retry, and some immediate application emails need a separate resend path. Do not exhaust the real account to test this. Add fixtures for Zoho's known definite rejections, verify dispatch recovery and recipient-level deduplication, and retest after replenishment. See [Zoho Email API error codes](https://www.zoho.com/cpaas/help/api/email-api-error-codes.html). HQ shows a generic pending or review message for support and reports. The daily job collects dispatch counts, while Zoho provides per-message logs. HQ alone cannot distinguish a scheduled retry, exhausted credits, a stale attempt or accepted delivery.
- **Pre-launch operations.** Zoho showed 9,971 remaining messages before testing, one credit expiring 17 January 2027 and auto top-up disabled. Its customer-validation banner still asked for confirmation and did not establish completed review. Neither the staging nor the production agent had a custom block or warning threshold configured. Zoho reports a midnight Central European reset for configured daily limits and documents a 100/day cap ahead of customer validation. Confirm the effective account cap and validation status with Zoho, assign ownership for available credits and expiry, and agree how to recover and reconcile queued messages before launch.

### Final staged acceptance and branch comparison

See the [V1.0 release checklist](v1-release-checklist.md) for staging evidence, local verification, the scoped release synchronisation and outstanding acceptance ownership. The annual Checkout layout is aligned in the verified local and release candidate worktrees. Migration 0090 remains outside staging.

### Zoho queue recovery and HQ

Definite expiry, exhaustion and daily quota rejections enter the existing retry queue with a safe reason and next eligible time. Scheduled support, billing and match delivery retry after recovery without replaying accepted or uncertain sends. An email confirmation with an expired link still needs a fresh confirmation request. HQ Support & Reports distinguishes pending, retrying, sent to provider, failed and manual review without returning provider payloads or recipient data in the status. Provider acceptance alone does not establish mailbox delivery. Use Zoho's delivery log for that check. Before enabling production email, complete the mandatory anonymous artwork check in the release checklist.

### Inline wordmark staging acceptance

The staging Zoho sender embeds the approved PNG in the existing centred wordmark slot. The GitHub renderer remains the template source and retains the current staging artwork URLs and subject branding. External illustrations remain optional and the wordmark has readable alternative text. Confirm the CID and PNG in a fresh app-triggered message before promoting this staging-only visual change.

## Final reconciliation and acceptance

See the [V1.0 branch comparison and open acceptance checks](v1-branch-reconciliation.md). Verify the hosted migration ledger before approving migration 0090. Confirm provider acceptance and inbox receipt separately.

### Gallery cover and framing follow-up

Local implementation pins the cover in the first position. **Make cover photo** explicitly changes it, and removal promotes the next photo. Framing is stored per photograph in existing property details. Older offers retain their original cover crop. This change uses the existing JSON field and requires no schema migration.

Before staging sign-off, verify on desktop and a physical phone that ordinary reordering cannot displace the cover, that switching covers or removing the first photo restores the right framing, and that reopening both a saved draft and an existing offer retains the order and framing. Check that the touch handle scrolls the editor near the grid edges and that cancelling a crop leaves the saved framing intact. Account-based draft persistence is tracked separately.

Account-based Home Offer and Home Search drafts require the additive migration `0091_publishing_drafts.sql`. See [the publishing drafts preflight](v1-publishing-drafts-preflight.md) for staging sequencing, recovery and verification.
