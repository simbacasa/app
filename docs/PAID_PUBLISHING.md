# Paid publishing

Decided by Ezequiel and Boris on 7 Dec 2026. It replaces the launch-free
model (a 42-day campaign, with posts free for good).

## The rule

- **Until charging starts,** posting and editing are free for every approved member.
- **From the day it starts,** anything that puts a post up or changes it needs an active membership:
  posting, editing, "Available again", "Still looking" and new dates.
- **Taking a post down is always free:** marking it taken or found, closing it, deleting it.
- **Posts already up stay up until their dates pass** (current implementation; see the open
  decision below). That includes posts that went up before
  charging started and posts made under a membership that has since ended. They just can't be
  changed or put back up without a membership.

The same rule covers the start and any membership that ends. Nothing is stored per post, and
nothing is paused or taken down when a membership ends.

## Telling the community first

Boris, 7 Dec 2026: the charging date is announced to the community before it starts, and is never
hard-coded or set without his approval.

- Once `CHARGING_STARTS` is set to a future date, the home, membership and First Pride pages say
  "Paid publishing starts on <date>. Until then, posting and editing stay free." (`chargingNotice()`
  in `src/lib/launch-copy.ts`). The notice disappears at 00:00 Berlin on that day.
- Announce it in the Telegram group when the date is set (admins post it; the bot doesn't post in
  the group). The notice period is an open decision.
- The bot also tells members privately (`src/lib/member-notices.ts`, daily cron), once each:
  - the announcement, as soon as a date more than 7 days away is set;
  - a reminder in the last 7 days (11 Jan → 4 Jan);
  - "your membership runs until …" 14 days before a membership ends, and "your membership ended"
    within 7 days after (skipped if they already renewed, or if posting is still free then).
  It goes to approved members with Telegram who haven't blocked the bot and won't already have a
  membership on the first paid day. Moving the date sends both messages again for the new date.
  Needs migration 0020 (`bot_notices`).

## Open decisions

- **Decided (7 Dec 2026): posts live by their dates.** A post stays up until its dates pass, then
  expires. There is no fixed lifetime and no renewal. On the charging date, and when a membership
  ends, existing posts stay up; editing or putting a post back up needs a membership.
- **OPEN: the charging date itself, and how many days' notice the community gets.**

## Setting it

| Variable | Meaning |
|---|---|
| `CHARGING_STARTS` | A Berlin calendar date, `YYYY-MM-DD`. From 00:00 Berlin that day, posting and editing need a membership. **Unset means free.** |

Don't set it in production until members can get a membership. Until Stripe is built, an admin
can add one by hand:

```sql
INSERT INTO publishing_memberships (user_id, starts_at, ends_at, source)
VALUES ('<user id>', now(), now() + interval '1 year', 'admin');
```

## Where it lives

- `src/lib/publishing-rights.ts`: the rule.
- `src/lib/post-limits.ts` (`publishWithinLimit`): every path that puts a post up or edits it runs
  the check in one transaction, together with the two-post limit.
- `drizzle/migrations/0016_publishing_memberships.sql`: the `publishing_memberships` table,
  plus `paused_reason` for the coming availability confirmation.
- When refused, the API answers `402` with `needsPublishingMembership: true`.
- Tests: `src/lib/__tests__/publishing-rights.test.ts` (dates) and
  `publishing-rights.db.test.ts` (every case through the real routes, for offers and searches).
