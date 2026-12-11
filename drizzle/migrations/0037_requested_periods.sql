ALTER TABLE housing_requests ADD COLUMN IF NOT EXISTS requested_periods jsonb;
--> statement-breakpoint
ALTER TABLE housing_requests ADD COLUMN IF NOT EXISTS covered_periods jsonb;
