CREATE TABLE identity_provider_attempts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  provider text NOT NULL,
  session_ref text NOT NULL,
  status text NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'verified', 'inconclusive', 'expired')),
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL,
  resolved_at timestamptz,
  superseded_at timestamptz,
  UNIQUE (provider, session_ref),
  CHECK (expires_at > created_at)
);
CREATE UNIQUE INDEX identity_provider_current_attempt
  ON identity_provider_attempts (user_id) WHERE superseded_at IS NULL;

CREATE TABLE identity_provider_events (
  attempt_id uuid NOT NULL REFERENCES identity_provider_attempts(id) ON DELETE CASCADE,
  event_ref text NOT NULL,
  status text NOT NULL CHECK (status IN ('pending', 'verified', 'inconclusive', 'expired')),
  received_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (attempt_id, event_ref)
);
