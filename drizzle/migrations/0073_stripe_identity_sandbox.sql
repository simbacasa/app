ALTER TABLE identity_provider_attempts
  ADD COLUMN failure_reason text CHECK (failure_reason IN ('retryable', 'unsupported-document', 'consent-declined', 'human-review', 'cancelled')),
  ADD COLUMN provider_observed_at timestamptz,
  ADD COLUMN hosted_retries integer NOT NULL DEFAULT 0 CHECK (hosted_retries >= 0),
  ADD COLUMN evidence_cleanup_completed_at timestamptz;

ALTER TABLE deletion_cleanup ADD COLUMN provider_requested_at timestamptz;
ALTER TABLE deletion_cleanup DROP CONSTRAINT deletion_cleanup_kind_check;
ALTER TABLE deletion_cleanup ADD CONSTRAINT deletion_cleanup_kind_check
  CHECK (kind IN ('telegram_post', 'r2_object', 'didit_sandbox', 'stripe_identity_sandbox'));

CREATE TABLE identity_sandbox_requests (
  user_id text PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  fallback_reason text CHECK (fallback_reason IN ('technical', 'unsupported-document')),
  fallback_attempt_id uuid REFERENCES identity_provider_attempts(id) ON DELETE SET NULL,
  manual_requested_at timestamptz
);

CREATE TABLE identity_sandbox_routing (
  id integer PRIMARY KEY CHECK (id = 1),
  primary_provider text NOT NULL CHECK (primary_provider IN ('didit-sandbox', 'stripe-sandbox'))
);
