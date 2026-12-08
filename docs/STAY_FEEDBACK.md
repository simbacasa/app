# Private feedback after a stay

Decided by Boris on 8 Dec 2026: after a stay, **only the SimbaCasa team** sees how it went.
Nothing is public, nothing goes on a profile, and the other person never sees the answer.
The older public reviews feature (REVIEWS_ENABLED) stays off and untouched.

## Who gets asked, and when

- Only stays with a member on both sides: a host marked a place taken and picked a member as the guest (`stays.guest_id` set).
- From the move-out day (`stays.ends_on`), host and guest each see a prompt at the top of **My Posts**:
  "How did the stay with <name> go?", with three buttons (Great / Fine / Something wasn't right) and an optional note (up to 1000 characters).
  The same form is at `/stays/<id>/feedback`, which the bot links to.
- **Bot reminder:** one private Telegram message, the day after the move-out day (or within the next week if the daily job missed a day).
  It is sent by the daily cron through `src/lib/member-notices.ts` (key `stay-feedback:<stayId>` in `bot_notices`, so never twice).
  It goes only to people the bot can reach (approved, not banned, with Telegram, not blocking the bot), and not to anyone who already answered.
  This runs whether or not `CHARGING_STARTS` is set.
- One answer per person and stay. It can be changed for 7 days. Unanswered, the prompt disappears quietly 30 days after the move-out day.

## For the team (/admin)

- Section **After stays**: every answer, open flags first, then newest first.
  Each answer shows who wrote it, about whom, the note, and the place and dates, with links to both members and the place.
- **Something wasn't right** opens a flag: it is marked in red with a **Mark as handled** button, which records who handled it and when.
  The admin header shows the number of open flags.
- When a flag opens, every admin gets a private bot message with a link to it. The note itself stays on the site, not in Telegram.
- Editing only the note doesn't reopen a flag an admin has handled. Changing the answer to "Something wasn't right" opens one again.

Why not the `reports` table: reports are about a listing (they need a `listing_id`, one per reporter and listing).
Feedback is about a stay between two people, and the place may be deleted later. So the flag lives on the feedback row (`flag_open`, `handled_by`, `handled_at`).

## Data

Table `stay_feedback`, migration `drizzle/migrations/0025_stay_feedback.sql`, additive only:
`stay_id`, `author_id`, `role` (host/guest), `mood` (great/fine/not_right), `note`, `created_at`, `updated_at`, `flag_open`, `handled_by`, `handled_at`.
Unique per stay and author.

- Deleting an account deletes the feedback that person wrote (and, for a stay they hosted, the stay and its feedback).
- If the admin who handled a flag deletes their account, the "handled by" is cleared and the record stays.

Locally: `npm run db:migrate` adds the table.

## Code

- `src/lib/stay-feedback.ts`: rules, saving, the admin list, flags, which reminders are due
- `src/components/stay-feedback-form.tsx`: the form
- `src/app/stays/[id]/feedback/page.tsx`, `src/app/api/stays/[id]/feedback/route.ts`
- `src/app/my-listings/page.tsx` (prompt), `src/app/admin/page.tsx` + `layout.tsx` (list, count), `src/app/api/admin/route.ts` (`feedback-handled`)
- `src/lib/bot.ts` `onStayFeedbackFlagged` (tells admins)
- Tests: `src/lib/__tests__/stay-feedback.test.ts` (rules, and a check that only the admin page reads everyone's answers) and `stay-feedback.db.test.ts` (when it's asked, one answer per person, privacy, flags, reminder, deletion)
