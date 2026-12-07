-- Sprint 1, P0-E (7 Dec 2026): one row per website post that the bot
-- distributes to the group, keyed by a stable website post id
-- ("offer:<listing id>", later "search:<request id>"). It holds the Telegram
-- message id, a hash of the text last sent, and the delivery state, so that
-- retries and edits never post twice. Additive only: listings.telegram_message_id
-- stays and is still kept in step, so the previous app version keeps working.

CREATE TABLE IF NOT EXISTS "telegram_posts" (
  "post_key" text PRIMARY KEY,
  -- The group it was posted to. Null for rows carried over from before this table.
  "chat_id" text,
  "message_id" bigint,
  "content_hash" text,
  -- sent: message_id is live · pending: a send is in progress · unknown: a send
  -- got no answer, so it may have gone out (never re-sent automatically) ·
  -- failed: Telegram refused, nothing was posted (safe to retry) · removed.
  "state" text NOT NULL DEFAULT 'pending'
    CHECK ("state" IN ('pending', 'sent', 'unknown', 'failed', 'removed')),
  "attempts" integer NOT NULL DEFAULT 0,
  "last_error" text,
  "created_at" timestamptz NOT NULL DEFAULT now(),
  "updated_at" timestamptz NOT NULL DEFAULT now()
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_telegram_posts_state" ON "telegram_posts" ("state");
--> statement-breakpoint
INSERT INTO "telegram_posts" ("post_key", "message_id", "state")
SELECT 'offer:' || "id", "telegram_message_id", 'sent' FROM "listings"
WHERE "telegram_message_id" IS NOT NULL
ON CONFLICT ("post_key") DO NOTHING;
