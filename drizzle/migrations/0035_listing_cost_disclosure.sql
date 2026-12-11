ALTER TABLE listings ADD COLUMN IF NOT EXISTS utilities_included boolean;
--> statement-breakpoint
ALTER TABLE listings ADD COLUMN IF NOT EXISTS mandatory_costs text;
