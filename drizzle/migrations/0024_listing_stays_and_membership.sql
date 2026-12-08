ALTER TABLE "stays" ADD COLUMN IF NOT EXISTS "starts_on" integer;
--> statement-breakpoint
ALTER TABLE "listings" ADD COLUMN IF NOT EXISTS "requires_publishing_membership" boolean NOT NULL DEFAULT false;
--> statement-breakpoint
ALTER TABLE "listings" DROP CONSTRAINT IF EXISTS "listings_paused_reason_check";
--> statement-breakpoint
ALTER TABLE "listings" ADD CONSTRAINT "listings_paused_reason_check"
  CHECK ("paused_reason" IN ('confirmation', 'membership'));
