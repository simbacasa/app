# First Pride — Sprint 1 handover

> **Update 7 Dec 2026:** bot-mediated introductions are **CANCELLED — NOT REQUIRED** (Boris). The P0-H prototype has been removed in a follow-up commit (migration `0017_remove_introductions.sql`); rows below about introductions are kept as history. Replacement workstream: **Direct Telegram Contact — Privacy-Safe Implementation** (`docs/DIRECT_TELEGRAM_CONTACT.md`). Paid publishing rules (replaced the launch-free model, 7 Dec 2026): `docs/PAID_PUBLISHING.md`.

For: Ezequiel (review, merge, deploy) · Requested by: Boris · Prepared: 7 Dec 2026
Branch: `feature/first-pride-foundation` (local only, **not pushed**) · Base: `main` @ `6d40dad`
Status: all Sprint 1 items implemented and tested locally. Nothing merged, pushed or deployed. No production system, credential or real member was touched.

---

## 1. What is on the branch

Commits, oldest first (first-parent history):

| Commit | Item | Summary |
|---|---|---|
| `40219cc` | P0-A | Test sign-in can never run or grant admin on production (reverted 7 Dec, see below); seed guard |
| `396c267` | P0-D | Two live offers and two live searches per member, race-safe |
| `b61d9d3` | P0-E | Idempotent Telegram group posts (no duplicates on retry/edit) |
| `3873fb4` | P0-C, P0-F | Pause new ID uploads; hide reviews (pilot settings) |
| `09d5007` | P0-G | Account deletion incl. Telegram posts and stored files |
| `9cdae15` | P0-H | Bot-mediated introductions prototype (off by default) — **removed 7 Dec, cancelled** |
| `89f7bd0` | PR #1 | **Merge** of design PR #1 (`claude/project-thread-zexouk` @ `2be97a2`, full history kept) |
| `67c22bf` | P0-B | Outdated product copy corrected on the V6 screens |
| `fd1c118` | Pilot UI | ID-pause notice, reviews hidden, limit message, nav, introductions UI |

Local tag `sprint1-backend-only` = `9cdae15`: every backend/security change **without** the redesign. If you want to ship security first, that commit sits directly on `main` and can be reviewed/merged on its own; its server-side guards work with the current UI.

### Design PR #1: what was incorporated, what stays separate
* **Incorporated:** PR #1 merged unchanged with a merge commit (all 34 commits and authorship preserved), because the outdated copy P0-B had to fix lives in those V6 screens. No conflicts: PR #1 touches no API routes, schema or migrations. It also brings the fixed `package-lock.json` (`npm ci` works again).
* **Changed on top (P0-B):** copy only on home, First Pride (incl. ticket), About, Membership, post chooser, search form, search detail, join, verify, listing, member profile; ID badge hidden; bottom nav → Explore / Post / My posts / Profile (spec D12).
* **Still separate:** PR #1 itself stays open and unmerged. If this branch is merged, PR #1 becomes redundant (close it). If PR #1 is merged first, merging this branch afterwards is a fast follow with no conflicts. Brand Lab pages (`/brand-lab/*`, 404 on production) keep their historical proposals (e.g. "first 100 hosts") on purpose.

## 2. Architecture changes

| Area | Change | Files |
|---|---|---|
| Test sign-in | On under `next dev`. On any deployment (the live site included) only while `TEST_SIGN_IN_CODE` is set, and every sign-in needs that code. Restored to the original rule on 7 Dec 2026 (Ezequiel): the stricter version is not needed during testing. | `src/lib/dev-sign-in.ts` |
| Seed | `db:seed` / sample contacts refuse non-local DBs (override `SEED_ALLOW_NON_LOCAL_DATABASE=i-understand-this-erases-data`) and refuse production outright. | `src/lib/seed-guard.ts`, `scripts/seed.ts`, `scripts/sample-contacts.ts` |
| Post limits | `publishWithinLimit()`: transaction → `SELECT … FOR UPDATE` on the member's `users` row → count live posts → write. Used by every path that makes an offer or search live (create, edit-reopen, PATCH). Live = offer `published`; search `open` and check-out not passed. Drafts, taken, archived, hidden, found, closed, expired don't count. Editing an already-live post never trips it. Hosts can no longer re-publish a listing an admin hid. | `src/lib/post-limits.ts`, listing/request routes |
| Telegram posts | New `telegram_posts` table keyed by stable website post id (`offer:<id>`; `search:<id>` reserved). Stores message id, content hash, state. Per-post advisory lock; unchanged text = no call; failed edits retried as edits (re-post only if Telegram says the message is gone); a send is "claimed" in a committed write first, so a timeout/crash never leads to a second post (`unknown`, left for an admin); refused sends retried by the daily cron. `listings.telegram_message_id` still kept in step (rollback-safe). | `src/lib/telegram-posts.ts`, `src/lib/telegram-api.ts`, `src/lib/bot.ts` |
| Pilot settings | One module for the four flags below. | `src/lib/pilot-flags.ts` |
| ID pause | No ID upload URL issued and no submission accepted while paused (HTTP 423). Pending submissions and existing images untouched; admins can still finish them. Avatar/listing photos unaffected. Publishing gate follows `ID_CHECK_REQUIRED_TO_PUBLISH`. | `upload-url`, `id-check` routes, `session.ts`, `/verify` |
| Reviews | Hidden, not offered, not written (404), not requested by the bot. Tables and data kept. | `src/lib/stays.ts`, review route/page, `bot.ts`, member profile |
| Account deletion | `deleteAccount()`: lock user → archive offers / close searches (out of discovery at once) → queue external cleanup (group posts, listing photos, own avatar, ID images; **keys only**) → delete user (FK cascades: sessions, logins, posts, reveals, hosted stays, reviews, introductions). Queue processed immediately; failures retried by daily cron; nothing skipped silently. Reports a member filed are **kept with the reporter anonymised**. | `src/lib/account-deletion.ts`, `api/profile` |
| ~~Introductions (prototype)~~ **removed** | Request on an offer → bot DM to owner with Accept / Decline / Block / Stop-all buttons → nothing shared until accept → each side gets only what the other chose (@username or temporary Telegram contact link; no phone, no address). Callback answered only by the recipient's own Telegram id; double taps no-ops; 403 → `bot_dm_status=blocked`, request still on `/introductions`. | `src/lib/introductions.ts`, `api/introductions*`, `/introductions`, webhook |
| Tests | `npm run test:db` (new) runs DB integration tests against a disposable local Postgres; Telegram and R2 are fakes (stubbed `fetch`). | `vitest.db.config.mts`, `src/test/*` |

## 3. Migrations (all additive or relaxing; nothing dropped or rewritten)

Apply with the existing `npm run db:migrate`, in order. Tested on a fresh DB and on a seeded DB with existing Telegram message ids; re-running is harmless.

| File | Does |
|---|---|
| `0013_telegram_posts.sql` | Creates `telegram_posts`; **backfills** one row per listing with a `telegram_message_id` (state `sent`). |
| `0014_account_deletion.sql` | `reports.reporter_id` becomes nullable with `ON DELETE SET NULL` (was CASCADE); creates `deletion_cleanup`. |

### What account deletion keeps (records that may need to be retained)

Checked against the schema on this branch:

| Record | On deletion | Why |
|---|---|---|
| Payments, invoices, tax records | — | **None exist** (no Stripe yet). Nothing financial can be destroyed. Retention rules must be designed in before payments ship. |
| Reports the member filed about others | **Kept**, reporter anonymised | Moderation/safety record about someone else's listing. (On `main` these were deleted with the reporter.) |
| Admin decisions about other members (`reviewed_by`, `id_checked_by`) | **Kept**, admin anonymised | Unchanged behaviour. |
| Reports about the member's own listings | Deleted with the listing | Unchanged (cascade from listings). Decide whether these must be kept. |
| Ban status | Not reachable | Banned members can't delete themselves (`requireUser` refuses them); admins handle those cases. |
| Sessions, logins, profile, posts, photos, ID images, reveals, stays they hosted, reviews, introductions | Deleted | Not needed once the account is gone (spec ch. 16). |
| Server logs (Vercel), Telegram's own copies | Outside the app | Retention set by those services; for the privacy policy. |

No retention periods were invented. Open for legal review: whether any security/moderation record must be kept longer or in a different form, and the retention design for payments.
| `0015_introductions.sql` | Adds `users.intro_requests_paused`, `users.bot_dm_status`; creates `introductions`, `member_blocks`. |

Deploy order: migrate first, then deploy code (the previous app version keeps working against the migrated DB).

## 4. Environment variables (names only — no values here)

| Variable | Scope | Default if unset | Action |
|---|---|---|---|
| `TEST_SIGN_IN_CODE` | Production and previews, during testing | — | Turns test sign-in on, and is the code it asks for. Remove it to switch test sign-in off. |
| `ID_CHECK_REQUIRED_TO_PUBLISH` | All | **required** | Unchanged production rule. Set `false` only after DEC-2 is decided; otherwise members without a checked ID can't publish while uploads are paused. |
| `REVIEWS_ENABLED` | All | off | Leave unset for the pilot. |
| `INTRODUCTIONS_ENABLED` | Test deployment only | off | `true` only with a test bot + test group. |
| `TELEGRAM_BOT_TOKEN`, `TELEGRAM_GROUP_ID`, `TELEGRAM_LISTINGS_TOPIC_ID`, `TELEGRAM_WEBHOOK_SECRET` | Test deployment | — | Point at a **dedicated test bot and test group** for pilot testing. |
| `SEED_ALLOW_NON_LOCAL_DATABASE` | Never in Vercel | — | Only for seeding a disposable remote test DB. |

After changing the bot: re-run `scripts/telegram-setup.mjs`. Since the introductions removal the webhook no longer needs `callback_query`.

**Behaviour change to be aware of on deploy:** with defaults, ID uploads are paused but publishing still requires a checked ID. New members without one will see the paused notice and can't publish until DEC-2 sets `ID_CHECK_REQUIRED_TO_PUBLISH=false` (or uploads are reopened). This is deliberate: the code neither collects new ID documents nor silently drops the verification rule.

## 5. Security findings

* **URGENT — SEC-01 (test sign-in):** on `main`, a test-only sign-in path can be enabled on a deployed environment by configuration. Whether production is exposed depends on its configuration and database, which were **not** accessed. **Immediate action for Ezequiel, before any pilot invitation and independent of this branch:** run the read-only checks in the private note "SEC-01" (shared privately, deliberately not in this public repo) and apply its mitigation. This branch closes the code path for production regardless of configuration (regression tests: unit, route-level 404 without cookie, seed guard). *(7 Dec 2026, Ezequiel: accepted for the testing phase. Test sign-in stays on the live site behind `TEST_SIGN_IN_CODE`; remove that variable to switch it off.)*
* **URGENT — production database connections:** `src/db/index.ts` creates a new Postgres client on every `getDb()` call when `NODE_ENV=production` (only development reuses one). Each client keeps its own pool, so a busy serverless instance can open far more connections than needed and exhaust Neon's limit. Not changed in this sprint. **Check:** Neon dashboard → active connections over time, and Vercel logs for "too many connections"/"remaining connection slots". Fix is small (reuse one client per instance, as development already does) and should be its own reviewed PR.
* **Fixed on this branch:** racy post limit (3 parallel reactivations gave 4 live offers; now 10 parallel → exactly 2); duplicate group posts on edit errors/concurrency; account deletion leaving group posts and R2 files (listing photos, avatar, ID images); hosts could re-publish a listing an admin had hidden.
* **Still open:** ~~ID image handling is paused~~ *(7 Dec 2026: ID uploads reopened, no pause switch. Upload keys are bound to the uploader, photos over 25 MB are refused, and every admin view is logged in `id_check_views`. All admins can still view. Cloudflare, checked 7 Dec 2026: bucket `id-checks` has no custom domain and its public development URL is disabled; location Western Europe.)* Members see the full street address of listings (P0-9). No persistent rate limit on test sign-in (now limited to isolated previews). `src/db/index.ts` creates a new Postgres client per `getDb()` call in production (connection leak, flagged earlier).

## 6. Test results (local, 7 Dec 2026)

| Check | Result |
|---|---|
| `npm ci` | passes (lockfile from PR #1) |
| `npx vitest run` | **144 / 144** pass (15 files) |
| `npm run test:db` (local Postgres 16 + PostGIS) | **32 / 32** pass (5 files): limits incl. 10-way concurrency, Telegram idempotency incl. timeouts/429/manual deletion/10 concurrent syncs, ID pause, deletion incl. retry, introductions end to end |
| Negative controls | Removing the row lock or the advisory lock makes the concurrency tests fail |
| `npx tsc --noEmit` | clean |
| `npx next build` | passes |
| Migrations 0013–0015 | applied to fresh and seeded DBs; backfill verified; re-run harmless |
| Screenshots | 12 screens × desktop 1440 / mobile 390 (map tiles can't load in the sandbox) |

Not run: tests against a real Telegram bot (no test bot/credentials available), Vercel preview, iOS/Android Telegram in-app browser.

## 7. Production risks

1. SEC-01 configuration on production (above) — independent of this branch. *(7 Dec 2026, Ezequiel: accepted for the testing phase. Test sign-in stays on the live site behind `TEST_SIGN_IN_CODE`; remove that variable to switch it off.)*
2. Deploying with defaults pauses ID uploads (intended) and keeps the ID publish rule (see §4).
3. **Copy is ahead of behaviour: published home searches are NOT yet visible to other members and are NOT yet posted to Telegram**, although the updated copy says they are (Boris's requested model). The behaviour is Sprint 2 (P0-6/P0-7). The mismatch errs on the side of less privacy promised, not more, but should not go live for long without the feature.
4. **Street-address exposure (for review):** approved members see a listing's full address, including house number, on the listing page (visitors see only the area; Telegram posts show only the area). Boris's decision is area publicly, street only if the host opts in, exact address only privately (P0-9, DEC-4). Not changed in this sprint.
5. Migration 0014 changes report retention on account deletion (kept, anonymised) — confirm with legal (§8).
6. `unknown` Telegram sends require a manual check (rare; logged by the daily cron as `heldUnknown`).
7. ~~Introductions must stay off~~ Introductions removed (cancelled).
8. Production database connection handling (§5).

## 8. Unresolved decisions (not assumed approved)

Exact wording from the audit backlog (`FIRST_PRIDE_PILOT_BACKLOG.md`, "P0 · Product decisions still open"):

| ID | Decision | Recommendation |
|---|---|---|
| DEC-1 | Allow a limited bot relay of first messages when neither side can share a reachable link? | No for pilot (spec: no internal DM at launch); use temporary profile links |
| DEC-2 | ID for pilot: pause collection (recommended) or fix and keep as optional interim step | Pause |
| ~~DEC-3~~ | ~~Introduction limits~~ | Cancelled with introductions |
| DEC-4 | Street sharing default for hosts | Off |
| DEC-5 | Who among admins may see ID images if collection resumes | Named verification reviewers only |

Where the code depends on them: DEC-2 → `ID_CHECK_REQUIRED_TO_PUBLISH` (default keeps the rule); DEC-1/4/5 not implemented.

Other open items: legal retention periods for deleted accounts (none invented; reports kept anonymised, nothing else retained; no payment records exist yet); whether a banned member's Telegram id should be retained to prevent re-joining (today banned members can't self-delete); ID verification architecture; reputation system.

## 9. Local review

```bash
git checkout feature/first-pride-foundation        # once the branch is shared with you
npm ci
# Postgres 16 + PostGIS on localhost (any port); .env.local with DATABASE_URL, BETTER_AUTH_SECRET, BETTER_AUTH_URL=http://localhost:4000
npm run db:migrate && npm run db:seed
npm run dev                                         # http://localhost:4000, test sign-in works without a code under next dev
npx vitest run && npx tsc --noEmit
createdb simbacasa_test && psql -d simbacasa_test -c 'create extension postgis'
DATABASE_URL=postgres://…/simbacasa_test node scripts/migrate.mjs
TEST_DATABASE_URL=postgres://…@localhost:5432/simbacasa_test npm run test:db
```


## 10. Recommended next actions

1. **Ezequiel:** SEC-01 production checks and mitigation (private note) — first gate. Then the production database connection check (§5). *(7 Dec 2026, Ezequiel: accepted for the testing phase. Test sign-in stays on the live site behind `TEST_SIGN_IN_CODE`; remove that variable to switch it off.)*
2. Review this branch (or `sprint1-backend-only` first), then decide: merge this branch and close PR #1.
3. Decide DEC-2 (sets `ID_CHECK_REQUIRED_TO_PUBLISH`) and DEC-3.
4. Create a test bot, test group (with Homes / People looking topics) for search posts (P0-7) and, if DC-2 is approved, the direct-contact fallback test in `docs/DIRECT_TELEGRAM_CONTACT.md`.
5. Check the R2 ID bucket (no public access, EU, lifecycle rule) and delete pending ID images after review.
6. Sprint 2: People looking (P0-6), search posts in Telegram with two topics (P0-7, reusing `telegram_posts`), Direct Telegram Contact (P0-8, option A: username needed to be contactable, explained in copy), address visibility (P0-9), group-member recognition (P0-10), connection confirmation (P0-12), 2-year date horizon, minimal CI (install, tests, typecheck, `test:db` with a Postgres service), then the pilot walkthrough (P0-14) on a preview with its own database.
