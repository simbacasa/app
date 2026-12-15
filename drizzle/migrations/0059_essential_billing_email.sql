ALTER TABLE membership_billing_mail ADD COLUMN IF NOT EXISTS payload jsonb;
--> statement-breakpoint
ALTER TABLE membership_declarations ADD COLUMN IF NOT EXISTS expected_end_at timestamptz;
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS billing_email_dispatches (
  key text PRIMARY KEY,
  state text NOT NULL,
  attempted_at timestamptz NOT NULL,
  retry_at timestamptz,
  provider_reference text
);
