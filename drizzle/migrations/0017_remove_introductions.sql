-- 7 Dec 2026, product decision: no bot-mediated introductions. Members contact
-- each other directly on Telegram from the site. Removes the disabled
-- prototype from 0015 (it was never enabled or deployed, so these are empty).
-- Kept from 0015: users.bot_dm_status (whether the bot may send someone
-- notifications) — used by match alerts and confirmation reminders.
DROP TABLE IF EXISTS "introductions";
--> statement-breakpoint
DROP TABLE IF EXISTS "member_blocks";
--> statement-breakpoint
ALTER TABLE "users" DROP COLUMN IF EXISTS "intro_requests_paused";
