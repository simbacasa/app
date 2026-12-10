ALTER TABLE membership_billing ADD COLUMN IF NOT EXISTS failed_invoice_id text;
--> statement-breakpoint
ALTER TABLE membership_billing ADD COLUMN IF NOT EXISTS failed_period_at timestamptz;
--> statement-breakpoint
ALTER TABLE membership_billing ADD COLUMN IF NOT EXISTS first_term_ends_at timestamptz;
--> statement-breakpoint
ALTER TABLE listings ADD COLUMN IF NOT EXISTS availability_confirmed_at timestamptz;
--> statement-breakpoint
ALTER TABLE housing_requests ADD COLUMN IF NOT EXISTS availability_confirmed_at timestamptz;
--> statement-breakpoint
UPDATE listings SET availability_confirmed_at = now() WHERE status = 'published' AND availability_confirmed_at IS NULL;
--> statement-breakpoint
UPDATE housing_requests SET availability_confirmed_at = now() WHERE status = 'open' AND availability_confirmed_at IS NULL;
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS listing_publication_entitlements (
  id serial PRIMARY KEY,
  user_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind text NOT NULL CHECK (kind IN ('offer','search')),
  post_id integer NOT NULL,
  source text NOT NULL CHECK (source IN ('launch','paid','grace','legacy')),
  payment_id integer REFERENCES publishing_memberships(id) ON DELETE SET NULL,
  subscription_id text,
  published_at timestamptz NOT NULL DEFAULT now()
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS listing_publication_entitlements_post_idx ON listing_publication_entitlements (kind, post_id, id DESC);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS listing_publication_entitlements_subscription_idx ON listing_publication_entitlements (subscription_id);
--> statement-breakpoint
ALTER TABLE membership_declarations ADD COLUMN IF NOT EXISTS reviewed_at timestamptz;
--> statement-breakpoint
ALTER TABLE listings ADD COLUMN IF NOT EXISTS correction_baseline jsonb;
--> statement-breakpoint
ALTER TABLE housing_requests ADD COLUMN IF NOT EXISTS correction_baseline jsonb;
