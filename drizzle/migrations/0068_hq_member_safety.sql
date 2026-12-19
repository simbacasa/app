CREATE TABLE hq_member_safety_flags (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  member_id text UNIQUE REFERENCES users(id) ON DELETE CASCADE,
  telegram_digest text,
  email_digest text,
  reason text NOT NULL,
  context text NOT NULL DEFAULT '',
  actor_id text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL,
  retained_at timestamptz,
  CONSTRAINT hq_safety_reason CHECK (reason IN ('fraud', 'serious_safety', 'house_rules', 'repeated_misconduct', 'verification', 'other')),
  CONSTRAINT hq_safety_expiry CHECK (expires_at > created_at AND expires_at <= created_at + interval '24 months'),
  CONSTRAINT hq_safety_retention CHECK (
    (retained_at IS NULL AND member_id IS NOT NULL AND telegram_digest IS NULL AND email_digest IS NULL) OR
    (retained_at IS NOT NULL AND member_id IS NULL AND (telegram_digest IS NOT NULL OR email_digest IS NOT NULL) AND length(trim(context)) > 0)
  ),
  CONSTRAINT hq_safety_context_length CHECK (length(context) <= 500)
);
CREATE INDEX hq_safety_telegram ON hq_member_safety_flags (telegram_digest) WHERE telegram_digest IS NOT NULL;
CREATE INDEX hq_safety_email ON hq_member_safety_flags (email_digest) WHERE email_digest IS NOT NULL;
CREATE INDEX hq_safety_expiry_idx ON hq_member_safety_flags (expires_at);
ALTER TABLE listings ADD COLUMN hidden_by_member_suspension boolean NOT NULL DEFAULT false;
ALTER TABLE housing_requests ADD COLUMN hidden_by_member_suspension boolean NOT NULL DEFAULT false;
ALTER TABLE hq_sessions ADD COLUMN fresh_mfa_at timestamptz;
