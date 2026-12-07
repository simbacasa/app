-- Launch campaign (Product Spec V1.0, ch. 10 + D06, updated 7 Dec 2026):
-- every offer or search FIRST published during the 42-day launch campaign
-- keeps a listing-specific launch-free status until its owner withdraws it or
-- marks it fulfilled/found. There is no personal 30-day entitlement (it was
-- never implemented, so nothing is migrated away). Additive only.
--
-- Per post (offers = listings, searches = housing_requests):
--   first_published_at    set once, by the server, the first time the post goes live; never changed
--   publish_basis         why it may be live, decided at first publication; never changed:
--                           launch_free  first published inside the campaign window
--                           membership   first published after the campaign: needs annual membership
--                           pre_launch   first published before any campaign (pilot / existing posts)
--   publish_basis_campaign which campaign granted launch_free (provenance), e.g. "launch-2027-03-02"
--   publish_basis_source  "publish" (decided live) or "backfill" (this migration, for existing posts)
--   launch_free_ended_at / launch_free_end_reason
--                         one-way: set when the owner withdraws it or marks it fulfilled/found;
--                         a launch-free post that ended needs membership to go live again
--   paused_reason         why a post is paused: confirmation (availability not confirmed) or membership

ALTER TABLE "listings" ADD COLUMN IF NOT EXISTS "first_published_at" timestamptz;
--> statement-breakpoint
ALTER TABLE "listings" ADD COLUMN IF NOT EXISTS "publish_basis" text
  CHECK ("publish_basis" IN ('launch_free', 'membership', 'pre_launch'));
--> statement-breakpoint
ALTER TABLE "listings" ADD COLUMN IF NOT EXISTS "publish_basis_campaign" text;
--> statement-breakpoint
ALTER TABLE "listings" ADD COLUMN IF NOT EXISTS "publish_basis_source" text
  CHECK ("publish_basis_source" IN ('publish', 'backfill'));
--> statement-breakpoint
ALTER TABLE "listings" ADD COLUMN IF NOT EXISTS "launch_free_ended_at" timestamptz;
--> statement-breakpoint
ALTER TABLE "listings" ADD COLUMN IF NOT EXISTS "launch_free_end_reason" text
  CHECK ("launch_free_end_reason" IN ('withdrawn', 'fulfilled'));
--> statement-breakpoint
ALTER TABLE "listings" ADD COLUMN IF NOT EXISTS "paused_reason" text
  CHECK ("paused_reason" IN ('confirmation', 'membership'));
--> statement-breakpoint
ALTER TABLE "housing_requests" ADD COLUMN IF NOT EXISTS "first_published_at" timestamptz;
--> statement-breakpoint
ALTER TABLE "housing_requests" ADD COLUMN IF NOT EXISTS "publish_basis" text
  CHECK ("publish_basis" IN ('launch_free', 'membership', 'pre_launch'));
--> statement-breakpoint
ALTER TABLE "housing_requests" ADD COLUMN IF NOT EXISTS "publish_basis_campaign" text;
--> statement-breakpoint
ALTER TABLE "housing_requests" ADD COLUMN IF NOT EXISTS "publish_basis_source" text
  CHECK ("publish_basis_source" IN ('publish', 'backfill'));
--> statement-breakpoint
ALTER TABLE "housing_requests" ADD COLUMN IF NOT EXISTS "launch_free_ended_at" timestamptz;
--> statement-breakpoint
ALTER TABLE "housing_requests" ADD COLUMN IF NOT EXISTS "launch_free_end_reason" text
  CHECK ("launch_free_end_reason" IN ('withdrawn', 'fulfilled'));
--> statement-breakpoint
ALTER TABLE "housing_requests" ADD COLUMN IF NOT EXISTS "paused_reason" text
  CHECK ("paused_reason" IN ('confirmation', 'membership'));
--> statement-breakpoint

-- Existing posts were all published on save (the app has no drafts), so their
-- creation time is their first publication. They predate any campaign:
-- pre_launch, marked as backfilled. Drafts/hidden stay unset if never live.
UPDATE "listings" SET
  "first_published_at" = to_timestamp("created_at" / 1000.0),
  "publish_basis" = 'pre_launch', "publish_basis_source" = 'backfill'
WHERE "first_published_at" IS NULL AND "status" <> 'draft';
--> statement-breakpoint
UPDATE "housing_requests" SET
  "first_published_at" = to_timestamp("created_at" / 1000.0),
  "publish_basis" = 'pre_launch', "publish_basis_source" = 'backfill'
WHERE "first_published_at" IS NULL;
--> statement-breakpoint

-- Once granted, the first publication and its basis can never change, and an
-- ended launch-free status can't be revived. Enforced in the database so no
-- code path (or hand-written query) can quietly reset them.
CREATE OR REPLACE FUNCTION simbacasa_guard_publish_basis() RETURNS trigger AS $$
BEGIN
  IF OLD."first_published_at" IS NOT NULL AND NEW."first_published_at" IS DISTINCT FROM OLD."first_published_at" THEN
    RAISE EXCEPTION 'first_published_at is immutable once set';
  END IF;
  IF OLD."publish_basis" IS NOT NULL AND (NEW."publish_basis" IS DISTINCT FROM OLD."publish_basis"
      OR NEW."publish_basis_campaign" IS DISTINCT FROM OLD."publish_basis_campaign"
      OR NEW."publish_basis_source" IS DISTINCT FROM OLD."publish_basis_source") THEN
    RAISE EXCEPTION 'publish_basis is immutable once set';
  END IF;
  IF OLD."launch_free_ended_at" IS NOT NULL AND (NEW."launch_free_ended_at" IS DISTINCT FROM OLD."launch_free_ended_at"
      OR NEW."launch_free_end_reason" IS DISTINCT FROM OLD."launch_free_end_reason") THEN
    RAISE EXCEPTION 'an ended launch-free status cannot be changed';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;
--> statement-breakpoint
DROP TRIGGER IF EXISTS "trg_listings_publish_basis" ON "listings";
--> statement-breakpoint
CREATE TRIGGER "trg_listings_publish_basis" BEFORE UPDATE ON "listings"
  FOR EACH ROW EXECUTE FUNCTION simbacasa_guard_publish_basis();
--> statement-breakpoint
DROP TRIGGER IF EXISTS "trg_requests_publish_basis" ON "housing_requests";
--> statement-breakpoint
CREATE TRIGGER "trg_requests_publish_basis" BEFORE UPDATE ON "housing_requests"
  FOR EACH ROW EXECUTE FUNCTION simbacasa_guard_publish_basis();
--> statement-breakpoint

-- Annual publishing membership (pay-what-you-want, no auto-renewal). Payments
-- are not built yet (backlog P1-4): rows will come from the payment webhook or
-- an admin. One row per paid period; active while starts_at <= now < ends_at.
CREATE TABLE IF NOT EXISTS "publishing_memberships" (
  "id" serial PRIMARY KEY,
  "user_id" text NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "starts_at" timestamptz NOT NULL,
  "ends_at" timestamptz NOT NULL,
  "source" text NOT NULL CHECK ("source" IN ('payment', 'voluntary_contribution', 'admin')),
  -- e.g. the payment provider's event or session id: unique, so a repeated
  -- webhook can never create a second membership.
  "external_ref" text UNIQUE,
  "amount_cents" integer CHECK ("amount_cents" IS NULL OR "amount_cents" >= 0),
  "currency" text,
  "created_at" timestamptz NOT NULL DEFAULT now(),
  CHECK ("ends_at" > "starts_at")
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_memberships_user" ON "publishing_memberships" ("user_id", "ends_at");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_listings_basis" ON "listings" ("status", "publish_basis");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_requests_basis" ON "housing_requests" ("status", "publish_basis");
