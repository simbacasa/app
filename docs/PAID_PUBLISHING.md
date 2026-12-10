# Paid publishing

Decided by Ezequiel and Boris on 7 Dec 2026. It replaces the launch-free
model (a 42-day campaign, with posts free for good).

## The rule

- **Until charging starts,** posting and editing are free for every approved member.
- **From the day it starts,** anything that puts a post up or changes it needs an active membership:
  posting, editing, "Available again", "Still looking" and new dates.
- **Taking a post down is always free:** marking it taken or found, closing it, deleting it.
- **Posts from the free period run through their original dates.** Offers and searches published
  before charging starts stay up until their dates pass, even after the charging date.
- **Posts stay live through their dates.** A home offer or search published or edited while the
  member's membership is active stays up until its own dates pass, even after the membership ends.
  Nothing is paused or taken down when a membership ends. (The `requires_publishing_membership`
  column once planned in migration 0024 was dropped before it reached the shared database.)
- **After a membership ends,** posting something new, editing, new dates or "Put it back up" need a
  renewal, as above. The one-year limit on an offer's dates stays.

## Telling the community first

Boris, 8 Dec 2026: we say publicly that **posting is free for the first 6 weeks after launch**;
after that, publishing a home or a home search needs a membership. While `CHARGING_STARTS` is
unset, the membership and About pages say exactly that (`LAUNCH_OFFER` /
`freePeriodText()` in `src/lib/launch-copy.ts`). Once a date is set they name the date instead, and
from that day they say a membership is needed. The date itself still needs Boris's approval and is
not set or hard-coded.

Boris, 7 Dec 2026: the charging date is announced to the community before it starts, and is never
hard-coded or set without his approval.

- Once `CHARGING_STARTS` is set to a future date, the home and membership pages say
  "Paid publishing starts on <date>. Until then, posting and editing stay free." (`chargingNotice()`
  in `src/lib/launch-copy.ts`). The notice disappears at 00:00 Berlin on that day.
- Announce it in the Telegram group when the date is set (admins post it; the bot doesn't post in
  the group). The notice period is an open decision.
- The bot also tells members privately (`src/lib/member-notices.ts`, daily cron), once each:
  - the announcement, as soon as a date more than 7 days away is set;
  - a reminder in the last 7 days (11 Jan → 4 Jan);
  - "your membership runs until …" 14 days before a membership ends, and "your membership ended"
    within 7 days after, both saying that posts stay up through their dates (skipped if they already renewed, or if posting is still free then).
  It goes to approved members with Telegram who haven't blocked the bot and won't already have a
  membership on the first paid day. Moving the date sends both messages again for the new date.
  Needs migration 0020 (`bot_notices`).

## Open decisions

- **Decided (8 Dec 2026), replaces the 7 Dec decision:** free-period offers and all searches run
  through their original dates. Home offers published under a paid membership are paused when it
  ends and their Telegram posts removed; after renewal, "Put it back up" restores the remaining
  future dates. Every new offer has one date range, and its latest checkout is one calendar year
  after it first went live. Edits and renewals keep that deadline.
- **Decided (8 Dec 2026, Boris), replaces the earlier 8 Dec decision:** posts published during an
  active membership stay live through their dates after it ends; nothing is paused on expiry. The
  daily pause job (`pauseOffersWithExpiredMembership`) and the read-time membership filter are
  removed. Ezequiel co-decided the earlier rule and should be told.
- **OPEN: the charging date itself, and how many days' notice the community gets.**

## Setting it

| Variable | Meaning |
|---|---|
| `CHARGING_STARTS` | A Berlin calendar date, `YYYY-MM-DD`. From 00:00 Berlin that day, posting and editing need a membership. **Unset means free.** |

Don't set it in production until members can get a membership.

## Paying (Stripe)

Members pay on `/membership`: €25 (preselected), €50 or their own amount from €10, once, for 12
months. Nothing renews by itself. Paying again before the year ends adds a year after it.

- The amount is set in our code (Stripe Checkout with `price_data`), so no Stripe prices are needed
  and test and live mode work the same way.
- A payment becomes a `publishing_memberships` row (`source 'payment'`, `external_ref` = the Checkout
  Session id). The webhook (`/api/stripe-webhook`) and the membership page, when Stripe sends the
  member back, both record it; whichever comes second does nothing.
- Stripe emails the receipt. We send no email.
- Settings: `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET` (see `.env.example`). Test keys locally,
  live keys only in production.

An admin can still add a membership by hand:

```sql
INSERT INTO publishing_memberships (user_id, starts_at, ends_at, source)
VALUES ('<user id>', now(), now() + interval '1 year', 'admin');
```

## Where it lives

- `src/lib/publishing-rights.ts`: the rule.
- `src/lib/post-limits.ts` (`publishWithinLimit`): every path that puts a post up or edits it runs
  the check in one transaction, together with the two-post limit.
- `src/lib/stripe-membership.ts`: Stripe Checkout and recording payments.
- `drizzle/migrations/0016_publishing_memberships.sql`: the `publishing_memberships` table,
  plus `paused_reason` for the coming availability confirmation.
- When refused, the API answers `402` with `needsPublishingMembership: true`.
- Tests: `src/lib/__tests__/publishing-rights.test.ts` (dates) and
  `publishing-rights.db.test.ts` (every case through the real routes, for offers and searches).
