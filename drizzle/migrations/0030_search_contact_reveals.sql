ALTER TABLE "contact_reveals"
  ALTER COLUMN "listing_id" DROP NOT NULL,
  ADD COLUMN "request_id" integer REFERENCES "housing_requests" ("id") ON DELETE CASCADE,
  ADD CONSTRAINT "contact_reveal_one_post" CHECK (num_nonnulls("listing_id", "request_id") = 1);
--> statement-breakpoint
CREATE INDEX "idx_reveals_request" ON "contact_reveals" ("request_id");
