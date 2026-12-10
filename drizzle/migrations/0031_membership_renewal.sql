CREATE TABLE IF NOT EXISTS membership_billing (
  user_id text PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  customer_id text UNIQUE,
  subscription_id text UNIQUE,
  checkout_id text UNIQUE,
  status text NOT NULL DEFAULT 'pending',
  email text NOT NULL,
  locale text NOT NULL CHECK (locale IN ('en','de')),
  consent_version text NOT NULL,
  consent_at timestamptz NOT NULL,
  contribution_cents integer NOT NULL CHECK (contribution_cents >= 1000),
  starts_at timestamptz,
  renewal_at timestamptz,
  cancel_at timestamptz,
  grace_until timestamptz
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS membership_billing_events (
  key text PRIMARY KEY,
  user_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind text NOT NULL,
  details jsonb NOT NULL DEFAULT '{}',
  created_at timestamptz NOT NULL DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS membership_billing_mail (
  key text PRIMARY KEY,
  user_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind text NOT NULL,
  period_at timestamptz NOT NULL,
  sent_at timestamptz
);
--> statement-breakpoint
ALTER TABLE listings ADD COLUMN IF NOT EXISTS launch_entitled boolean NOT NULL DEFAULT false;
--> statement-breakpoint
ALTER TABLE housing_requests ADD COLUMN IF NOT EXISTS launch_entitled boolean NOT NULL DEFAULT false;
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS membership_declarations (
  id text PRIMARY KEY,
  kind text NOT NULL CHECK (kind IN ('cancel','extraordinary','withdraw')),
  name text NOT NULL,
  contract_ref text NOT NULL,
  email text NOT NULL,
  locale text NOT NULL CHECK (locale IN ('en','de')),
  desired_date text,
  reason text,
  submitted_at timestamptz NOT NULL DEFAULT now(),
  effective_at timestamptz,
  confirmed_at timestamptz
);
