-- Posts go to the topic for their place (src/lib/telegram-topics.ts,
-- decided 10 Dec 2026). Remember which topic each message is in, so a post
-- whose place changes moves to the new topic. Home swaps get a second row,
-- "offer:<id>:swap" / "search:<id>:swap", for their copy in Home Swapping.
-- Additive only.
ALTER TABLE "telegram_posts" ADD COLUMN IF NOT EXISTS "topic_id" bigint;
