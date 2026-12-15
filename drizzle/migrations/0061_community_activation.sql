ALTER TABLE users ADD COLUMN community_activation_required boolean NOT NULL DEFAULT false,
  ADD COLUMN community_entry_source text CHECK (community_entry_source IN ('telegram', 'invitation')),
  ADD COLUMN community_approved_at timestamptz,
  ADD COLUMN community_launch_waived_at timestamptz,
  ADD COLUMN community_activated_at timestamptz;
--> statement-breakpoint
UPDATE users SET community_activation_required = true,
  community_entry_source = CASE WHEN invited_by_id IS NOT NULL THEN 'invitation' ELSE NULL END
WHERE member_status = 'pending';
--> statement-breakpoint
ALTER TABLE users ALTER COLUMN community_activation_required SET DEFAULT true;
--> statement-breakpoint
CREATE TABLE community_joining_payments (
  user_id text PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  checkout_id text NOT NULL UNIQUE,
  approval_at timestamptz NOT NULL,
  paid_at timestamptz,
  payment_intent_id text UNIQUE
);
--> statement-breakpoint
ALTER TABLE listings DROP CONSTRAINT listings_paused_reason_check,
  ADD CONSTRAINT listings_paused_reason_check CHECK (paused_reason IN ('confirmation', 'pricing_review', 'membership_expiry'));
--> statement-breakpoint
ALTER TABLE housing_requests DROP CONSTRAINT housing_requests_paused_reason_check,
  ADD CONSTRAINT housing_requests_paused_reason_check CHECK (paused_reason IN ('confirmation', 'membership_expiry'));
--> statement-breakpoint
CREATE TABLE membership_scheduled_changes (
  user_id text PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  subscription_id text NOT NULL,
  schedule_id text NOT NULL UNIQUE,
  price_id text NOT NULL,
  billing_interval text NOT NULL CHECK (billing_interval IN ('month', 'year')),
  contribution_cents integer NOT NULL CHECK (contribution_cents % 100 = 0 AND
    contribution_cents BETWEEN 500 AND 99999900 AND (billing_interval <> 'year' OR contribution_cents >= 3000)),
  effective_at timestamptz NOT NULL
);
--> statement-breakpoint
ALTER TABLE users ADD COLUMN id_verification_method text;
