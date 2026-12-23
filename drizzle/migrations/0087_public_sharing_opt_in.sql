ALTER TABLE listings ADD COLUMN allow_public_sharing boolean NOT NULL DEFAULT false;
--> statement-breakpoint
ALTER TABLE housing_requests ADD COLUMN allow_public_sharing boolean NOT NULL DEFAULT false;
