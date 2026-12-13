ALTER TABLE hq_accounts
  ALTER COLUMN password_hash DROP NOT NULL,
  ADD COLUMN oidc_issuer text,
  ADD COLUMN oidc_subject text,
  ADD CONSTRAINT hq_account_identity_check CHECK (
    (password_hash IS NOT NULL AND oidc_issuer IS NULL AND oidc_subject IS NULL)
    OR (password_hash IS NULL AND oidc_issuer IS NOT NULL AND oidc_subject IS NOT NULL)
  ),
  ADD CONSTRAINT hq_oidc_identity_unique UNIQUE (oidc_issuer, oidc_subject);

ALTER TABLE hq_sessions
  ADD COLUMN auth_method text NOT NULL DEFAULT 'local'
    CHECK (auth_method IN ('local', 'oidc')),
  ADD COLUMN mfa_at timestamptz,
  ADD CONSTRAINT hq_session_mfa_check CHECK ((auth_method = 'oidc') = (mfa_at IS NOT NULL));

CREATE TABLE hq_oidc_challenges (
  browser_hash text PRIMARY KEY,
  state_hash text NOT NULL,
  nonce text NOT NULL,
  verifier text NOT NULL,
  expires_at timestamptz NOT NULL
);
CREATE INDEX hq_oidc_challenges_expiry ON hq_oidc_challenges(expires_at);
