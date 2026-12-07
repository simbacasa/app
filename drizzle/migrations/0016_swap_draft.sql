-- LOCAL DRAFT (7 Dec 2026), not approved: a home search can offer one of the
-- seeker's own listings as a swap. Additive only; null == no swap offered.
ALTER TABLE "housing_requests" ADD COLUMN IF NOT EXISTS "swap_listing_id" integer
  REFERENCES "listings"("id") ON DELETE SET NULL;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_requests_swap_listing" ON "housing_requests" ("swap_listing_id")
  WHERE "swap_listing_id" IS NOT NULL;
