# Listing-specific launch-free status — handover

For Ezequiel. Decision by Boris, 7 Dec 2026. Branch `claude/project-thread-sznk5t`, built on top of
`feature/first-pride-foundation` (89f9b2a) without rewriting it. Nothing merged or deployed, and no
production data touched.

## The rule

- During the 42-day public-launch campaign, approved members publish offers and searches for free.
- Every post **first published** inside the campaign keeps a launch-free status **for that post**.
  It lasts until the owner withdraws it or marks it fulfilled (offer `taken` / `archived`,
  search `found` / `closed`).
- These do **not** end the free status: the campaign ending, a membership lapsing, edits, a
  confirmation pause, putting the same post back up, or date expiry. The daily cron archives
  expired offers directly, not through `setListingStatus`.
- Still applies to free posts: the 2+2 active limits, dates, moderation (hidden), and availability
  confirmation.
- Posts first published after the campaign need an active annual publishing membership while live.
- Free status isn't transferable. A copy of an old post counts as a new post. A withdrawn or
  fulfilled post that goes back up is treated like a new post at that moment.
- Removed: there is no 30-day personal entitlement, no later-of-expiry logic, no free-month trial
  and no first-100 rule. None of these existed in code, so only the copy changed. The annual
  membership mechanism stays (`publishing_memberships`).

## Configuration (never hard-coded)

| Env | Meaning |
|---|---|
| `LAUNCH_CAMPAIGN_START` | Campaign day 1, as a Berlin calendar date `YYYY-MM-DD`. **Unset = no campaign** (the pilot): posts are stamped `pre_launch` and nothing is gated. |
| `LAUNCH_CAMPAIGN_DAYS` | Length of the campaign; default 42. |
| `LAUNCH_CAMPAIGN_ID` | Provenance label stored on each free post; default `launch-<start>`. |

The boundaries follow the app's Berlin day numbers. Day 1 starts at 00:00 Berlin. Day 42 ends at
23:59:59.999 Berlin, and DST is handled. A malformed value throws instead of guessing.

**Don't set `LAUNCH_CAMPAIGN_START` in production until memberships can be granted** (payments,
P1-4, or an admin tool). After the campaign ends, nobody could publish a new post without one.

## How it's enforced

Every path that makes a post live already runs through `publishWithinLimit()`. That function
locks the member's users row, counts, then writes, all in one transaction. Inside that same
transaction it now:

1. Reads the post's stored basis and calls `needsMembershipToPublish()`.
2. If a membership is needed and there's no active one, throws, and the route answers **402**
   `{needsPublishingMembership: true}`.
3. After the write, stamps `first_published_at` and the basis, but only if
   `first_published_at IS NULL`. It also clears `paused_reason`.

The decision uses the server clock only. It never uses creation dates, listing dates, anything
from the browser, or payment status.

A DB trigger makes `first_published_at`, the basis fields and an ended free status immutable once
set, so a bug or a manual `UPDATE` can't re-grant free status.

The daily cron calls `pausePostsWithoutRight()`. It pauses live posts with basis `membership`
whose owner has no active membership. After the campaign it also pauses posts whose free status
the owner ended. It never touches unended launch-free posts. Paused offers are taken off Telegram
through `syncListingPost`.

## Files

- **New**
  - `drizzle/migrations/0016_launch_free_listings.sql`
  - `src/lib/publishing-rights.ts`
  - `src/lib/launch-copy.ts`
  - `src/lib/__tests__/publishing-rights.test.ts`
  - `src/lib/__tests__/publishing-rights.db.test.ts`
  - this document
- **Logic**
  - `src/lib/post-limits.ts`: rights check and stamp inside the transaction.
  - `src/lib/listings.ts`, `src/lib/requests.ts`: owner status changes end the free status.
  - `src/app/api/cron/daily/route.ts`: the membership sweep.
  - The four listings/requests routes: 402 handling.
- **Paused state**
  - `src/db/schema.ts`: `paused` status and the new columns/table.
  - `src/app/listing/[id]/page.tsx`: non-owners get 404.
  - `src/lib/contact.ts`: no contact reveal.
  - `src/components/request-status-badge.tsx`
  - `src/components/my-listing-actions.tsx`: "Put it back up".
  - `src/app/my-listings/page.tsx`: paused reasons and a "Free launch listing" badge.
- **Copy**
  - `src/app/page.tsx`, `src/app/membership/page.tsx`, `src/app/first-pride/page.tsx`.
  - All three read from `launch-copy.ts` and are marked "Planned for our public launch".

## Schema (migration 0016, additive)

On both `listings` and `housing_requests`:

- `first_published_at timestamptz`
- `publish_basis` (`launch_free` | `membership` | `pre_launch`)
- `publish_basis_campaign`
- `publish_basis_source` (`publish` | `backfill`)
- `launch_free_ended_at`
- `launch_free_end_reason` (`withdrawn` | `fulfilled`)
- `paused_reason` (`confirmation` | `membership`)

The status enums gain `paused`. They are text columns, so no type change is needed.

New table `publishing_memberships`:

- `user_id` FK, cascade on delete
- `starts_at`, `ends_at`, with CHECK `ends_at > starts_at`
- `source` (`payment` | `voluntary_contribution` | `admin`)
- `external_ref` UNIQUE, for payment idempotency later
- `amount_cents`, `currency`

Plus the indexes and the immutability trigger.

## Migration considerations

- **Backfill.** Every existing non-draft listing and every request gets `first_published_at` set
  to its creation time, with basis `pre_launch` and source `backfill`. That's an `UPDATE` of
  existing rows: run it against a Neon branch first, and only in production with Ezequiel's go.
- **Pilot posts.** `pre_launch` posts are not gated after launch, the same as launch-free posts
  (open decision below).
- **Numbering clash.** Boris's local-only swap draft on his Mac also uses `0016`. Whichever lands
  second must be renumbered.
- **Rollback.** Drop the trigger and function, the new table, and the new columns. Rows set to
  `paused` would need to go back to `archived` (offers) or `closed` (searches) first.

## Tests

- `npx vitest run`: **155 passed** (144 before, plus 11 new).
- `npm run test:db`: **62 passed** (32 before, plus 30 new), against a local Postgres + PostGIS.
- `npx tsc --noEmit`: clean.

The DB tests call the real routes with a fixed clock (`vi.setSystemTime`) and a test-only
campaign start (`vi.stubEnv`). Each of Boris's 14 cases runs for offers and for searches. Case 14
also compares the two timelines step by step.

| # | Case | Test |
|---|---|---|
| 1 | Day-1 publication → free, provenance stored | "1. …" |
| 2 | Last second of day 42 → free | "2. …" |
| 3 | Stays free after the campaign; the sweep ignores it | "3. …" |
| 4 | New post on day 43 → 402; with a membership → `membership` basis | "4. …" |
| 5 | Edited after day 42 → still free, first publication unchanged | "5. …" |
| 6, 7 | Paused for confirmation keeps its status; reactivated later → still free | "6. … 7. …" |
| 8 | Membership expiry doesn't affect a launch-free post | "8. …" |
| 9 | Membership expiry pauses a paid post; renewal lets it go back up | "9. …" |
| 10 | A copy of an old free post after the campaign → 402; the trigger refuses re-granting | "10. …" |
| 11 | Withdrawn or fulfilled → free status ends; reactivating or editing → 402 | "11. …" |
| 12 | 8 concurrent creates → 2 live; concurrent reactivations after the campaign → none | "12. …" |
| 13 | Publishing and the daily sweep agree at the exact boundary (plus unit tests around DST) | "13. …" |
| 14 | Offers and searches give identical decisions | "14. …" |

## Unresolved edge cases (need a product decision)

1. **Changing the address of a free offer.** The owner could turn it into a different property
   and keep the free status. Options: end the free status when the address moves beyond X km, or
   flag it for moderation.
2. **Pilot (`pre_launch`) posts after launch.** They currently stay free like launch-free posts.
   They could instead be treated as launch-free only if republished during the campaign.
3. **Withdrawn during the campaign, then reposted during it.** The repost is allowed, but it gets
   no new permanent free status, because the first publication is stamped once. The owner might
   expect it to be free again.
4. **Admin unhide** sets the status directly and skips the rights check. That's harmless now,
   because hide/unhide doesn't end free status, but it should be noted.
5. **No way to grant memberships yet.** Payments (P1-4) or an admin grant tool are needed before
   the campaign start is set.
6. **The confirmation schedule (P1-2) isn't built.** `pauseForConfirmation()` is the transition it
   will use.
7. **Paused UX.** A paused post's Telegram post is removed. Members aren't notified of the pause
   yet; that's the notifications backlog.
