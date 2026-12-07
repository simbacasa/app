-- Sprint 1, P0-H (7 Dec 2026): prototype of bot-mediated introductions, behind
-- INTRODUCTIONS_ENABLED (off by default). Additive only.

ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "intro_requests_paused" boolean NOT NULL DEFAULT false;
--> statement-breakpoint
-- Whether the bot can message this person: unknown until it tries, ok after a
-- message went through or they pressed Start, blocked after Telegram said no.
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "bot_dm_status" text NOT NULL DEFAULT 'unknown'
  CHECK ("bot_dm_status" IN ('unknown', 'ok', 'blocked'));
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "introductions" (
  "id" serial PRIMARY KEY,
  "requester_id" text NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "recipient_id" text NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  -- The post it's about: an offer (listing) now, a search later.
  "post_kind" text NOT NULL CHECK ("post_kind" IN ('offer', 'search')),
  "post_id" integer NOT NULL,
  "status" text NOT NULL DEFAULT 'pending'
    CHECK ("status" IN ('pending', 'accepted', 'declined', 'cancelled')),
  -- What each side chose to share, only ever shown to the other side after
  -- acceptance: {"kind":"username"} or {"kind":"link","url":"..."}.
  "requester_share" jsonb NOT NULL,
  "recipient_share" jsonb,
  "created_at" timestamptz NOT NULL DEFAULT now(),
  "responded_at" timestamptz,
  "expires_at" timestamptz NOT NULL,
  CHECK ("requester_id" <> "recipient_id")
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_intros_recipient" ON "introductions" ("recipient_id", "status");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_intros_requester" ON "introductions" ("requester_id", "created_at");
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "uq_intros_pending" ON "introductions" ("requester_id", "recipient_id", "post_kind", "post_id")
  WHERE "status" = 'pending';
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "member_blocks" (
  "blocker_id" text NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "blocked_id" text NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "created_at" timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY ("blocker_id", "blocked_id")
);
