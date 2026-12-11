# Direct Telegram Contact — Privacy-Safe Implementation

**Decision (Boris, 7 Dec 2026).** Bot-mediated introductions are CANCELLED — NOT REQUIRED.
Approved members contact each other directly on Telegram from the website:
**discover a listing → view the member → contact them directly on Telegram.**

The bot (SimbaCasa Kitten) supports the marketplace and does not stand between members. It keeps
these jobs:

- posting offers and searches to their topics;
- updating and removing those posts;
- match notifications;
- availability-confirmation reminders;
- account and operational messages.

None of these are affected by this change.

This workstream is not a new introduction service. There is no "I'm interested" request, no
accept/decline step, no bot introduction and no approval workflow.

## 1. What exists today

- `src/lib/contact.ts`: a signed-in approved member presses "Show contact" on a listing.
  - The reveal is logged and rate-limited (40 a day).
  - It returns the host's public `@username` as a `t.me/<username>` link.
  - If the host has no username, it answers "This host hasn't added a contact handle yet."
- `requireContactableUser()` / `requirePublisher()`: posting needs a Telegram username, so every
  live post already has a reachable owner.
- Members without a username can browse, but they can't post. They also can't be contacted, and
  that matters once searches ("People looking", P0-6) are visible.
- The Sprint 1 introductions prototype (P0-H) was off by default (`INTRODUCTIONS_ENABLED`) and was
  never deployed. **It has been removed** (see section 5).

## 2. The constraint

Logging in with Telegram tells us a person's numeric Telegram id, and their username if they have
one. That alone does **not** let another member open a chat with them.

Telegram's own link options:

| Option | Works without a username? | Privacy | Verdict |
|---|---|---|---|
| `t.me/<username>` | No | Shows only the username, which can be a pseudonym. No phone, no id. | **Reliable; today's model.** |
| `tg://user?id=<id>` on the website | Unreliable. Telegram documents it as a Bot API construct that "should be ignored by normal clients". It only works where the client already knows the person. | Exposes the private Telegram id. | Reject. |
| `t.me/+<phone>` | Yes | Exposes the phone number. | Reject. |
| Temporary profile link / QR (`t.me/contact/<token>`) | Yes. Telegram generates it for people without a username. | No phone or id is exposed. | **It expires.** It doesn't suit a listing that is live for weeks: members would need to keep pasting new links. Reject as the main path. |
| A mention of the owner inside the bot's group post (Bot API `text_mention`), plus a "Contact on Telegram" button on the site that opens that post | Mostly yes. Group members can open the owner's profile from the mention and press Message. | The id stays inside Telegram. Only group members, who can already see each other in the member list, can open the profile. The website never shows the id. | Feasible fallback (see B). |
| A bot relay or bot introduction | Yes | n/a | **Cancelled by decision.** |

**The limitation, plainly:** direct contact for every member, with no setup and no bot in the
middle, isn't possible with Telegram today. Each workable path needs one of two things from the
person being contacted: a public username, or membership of the SimbaCasa group with their post
published there.

## 3. Options (for approval; nothing built)

**A. Username required to be contactable (recommended baseline).**

- To publish an offer or a search, a member sets a Telegram username. This is already the rule
  for posting.
- The username can be a pseudonym, such as `@room_neukoelln_k`. It reveals no phone number or
  real name.
- Setting one takes about 30 seconds in Telegram settings and is free.
- Work needed:
  - a short how-to on the profile and post screens (copy only);
  - re-reading the username at each sign-in, since that code exists;
  - showing it on search posts too, when P0-6 lands.
- Pros: simplest, reliable on every Telegram client, no new data, no bot.
- Con: a few members must create a username before posting.

**B. Fallback for members who won't set a username: "Contact via our Telegram post".**

- The bot's group post for the listing or search names the owner with a `text_mention`.
- The website's contact button opens that post (`t.me/c/<group>/<message>`); the member taps the
  name and then Message.
- The bot only publishes, as it already does. It doesn't relay, introduce or approve anything.
- Pros: no username needed, and no id or phone on the website.
- Cons:
  - it only works for group members and for posts the bot has published;
  - it's one extra tap;
  - it depends on the owner's Telegram message privacy (anyone can message them by default);
  - client behaviour must be tested on iOS, Android, Desktop and Web with a test bot and test
    group before we rely on it.
- Effort: S–M, mostly testing.

**C. Temporary profile links pasted by the member.** Not recommended, because they expire.

**Recommendation:**

1. Keep **A** as the rule for the pilot, with friendlier copy.
2. Evaluate **B** only if pilot members actually refuse usernames. Test it with a test bot and
   test group first, and use no production messaging.

Don't expose ids or phone numbers anywhere.

## 4. Acceptance criteria (Direct Telegram Contact)

- A signed-in approved member opens a listing or search, views the member and reaches a Telegram
  chat with them in at most two taps. No request, approval or bot message is involved.
- Visitors and pending members never see a username, Telegram id or phone number.
- Every contact reveal is logged and rate-limited (40 a day).
- Members can't post without a reachable contact (A). The profile and post screens explain how to
  set a pseudonymous username.
- If B is approved:
  - the bot's group post names the owner with a mention, never an id or phone in the text;
  - the site's button links to the post, never to `tg://user?id`;
  - it is tested on 4 clients with 3 test accounts (with a username, without one, without one
    plus restricted message privacy).
- Bot distribution (offers and searches), updates and removals, notifications and reminders still
  pass their tests.

## 5. Code removed (Sprint 1 prototype P0-H)

**Confirmed disabled before removal:**

- `INTRODUCTIONS_ENABLED` defaulted to off.
- The UI, routes and bot callback were all gated by it.
- It was never deployed (Sprint 1 is an unmerged draft PR).

**Removed files:**

- `src/lib/introductions.ts`
- `src/app/api/introductions/route.ts`
- `src/app/api/introductions/[id]/route.ts`
- `src/app/introductions/page.tsx`
- `src/components/intro-request.tsx`
- `src/components/intro-actions.tsx`
- `src/components/intro-share-fields.tsx`
- `src/lib/__tests__/introductions.test.ts`
- `src/lib/__tests__/introductions.db.test.ts`

**Unhooked:**

- The listing page's "Ask for an introduction" box.
- The My posts link and the bottom-nav match.
- The `callback_query` handling in `bot.ts`, and the `callback_query` entry in the webhook's
  `allowed_updates` (`scripts/telegram-setup.mjs`).
- The `introductionsEnabled()` flag and its tests.
- The Drizzle definitions for `introductions`, `member_blocks` and `users.intro_requests_paused`.

**Migration `0017_remove_introductions.sql`:** drops `introductions`, `member_blocks` and
`users.intro_requests_paused` with `IF EXISTS`. The tables were never in production, so they're
empty wherever they exist.

**Kept:** `users.bot_dm_status`. It records whether the bot may message a member, which
notifications and reminders need. The `/start` handler still sets it to `ok`.

**Not touched:** Telegram posting (`telegram-posts.ts`), join-request approval, DMs for stays and
notifications, and the contact reveal.

## 6. Decisions requiring approval

- **DC-1:** Adopt A (username required to be contactable) for the pilot. *Recommended: yes.*
- **DC-2:** Test B (post mention fallback) with a test bot and group before the pilot? *Recommended:
  only if pilot recruits push back on usernames.*
- **DC-3:** Should searches ("People looking") show the seeker's username to approved members the
  same way offers do? *Recommended: yes, via the same logged reveal.*
- **Cancelled:** DEC-1 (bot relay) and DEC-3 (introduction limits).
- **Possible later item:** blocking and reporting between members. The `member_blocks` table was
  dropped with the prototype; reports already exist.

## Development update — optional publishing usernames

Approved members can create and manage offers and searches without a Telegram
username. Publishing still validates the session, onboarding, applicable ID
checks, membership entitlements and post limits. A username-less verified
member can use the existing contact flow to message someone with a public
Telegram username. Incoming direct contact still needs the post owner's
username. The website has no reviewed username-less inbound channel and never
exposes private Telegram IDs. The review step explains this limitation without
blocking publication.
