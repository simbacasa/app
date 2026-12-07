-- Publishing memberships (decided 7 Dec 2026, src/lib/publishing-rights.ts).
-- Until charging starts (CHARGING_STARTS), publishing and editing are free.
-- From that day, putting a post up or changing it needs an active membership.
-- Nothing is stored per post: posts already up stay up until their dates
-- pass. Additive only.

-- Why a post is paused (status "paused"): its availability wasn't confirmed
-- in time. The confirmation schedule itself comes later.
ALTER TABLE "listings" ADD COLUMN IF NOT EXISTS "paused_reason" text
  CHECK ("paused_reason" IN ('confirmation'));
--> statement-breakpoint
ALTER TABLE "housing_requests" ADD COLUMN IF NOT EXISTS "paused_reason" text
  CHECK ("paused_reason" IN ('confirmation'));
--> statement-breakpoint
-- One row per membership period. Payments (Stripe) aren't built yet; until
-- they are, an admin can add one by hand (source 'admin').
CREATE TABLE IF NOT EXISTS "publishing_memberships" (
  "id" serial PRIMARY KEY,
  "user_id" text NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "starts_at" timestamptz NOT NULL,
  "ends_at" timestamptz NOT NULL,
  "source" text NOT NULL CHECK ("source" IN ('payment', 'voluntary_contribution', 'admin')),
  "external_ref" text UNIQUE,
  "amount_cents" integer CHECK ("amount_cents" IS NULL OR "amount_cents" >= 0),
  "currency" text,
  "created_at" timestamptz NOT NULL DEFAULT now(),
  CHECK ("ends_at" > "starts_at")
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_memberships_user" ON "publishing_memberships" ("user_id", "ends_at");
