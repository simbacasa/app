-- Bot messages that must reach each person once (src/lib/member-notices.ts):
-- the paid-publishing announcement and one-week reminder, and the
-- "membership ending / ended" messages. One row per person and message, so
-- the daily cron never sends the same one twice. Additive only.
CREATE TABLE IF NOT EXISTS "bot_notices" (
  "user_id" text NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "notice_key" text NOT NULL,
  "outcome" text NOT NULL CHECK ("outcome" IN ('sending', 'sent', 'blocked')),
  "created_at" timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY ("user_id", "notice_key")
);
