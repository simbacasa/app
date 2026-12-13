CREATE TABLE hq_accounts (
  user_id text PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  email text NOT NULL UNIQUE CHECK (email = lower(email)),
  password_hash text NOT NULL,
  role text NOT NULL CHECK (role IN ('owner', 'reviewer')),
  disabled boolean NOT NULL DEFAULT false
);

CREATE TABLE hq_sessions (
  token_hash text PRIMARY KEY,
  user_id text NOT NULL REFERENCES hq_accounts(user_id) ON DELETE CASCADE,
  expires_at timestamptz NOT NULL
);
CREATE INDEX hq_sessions_expiry ON hq_sessions(expires_at);

CREATE TABLE hq_login_limit (
  bucket text PRIMARY KEY,
  window_start timestamptz NOT NULL,
  attempts integer NOT NULL CHECK (attempts > 0)
);

CREATE TABLE hq_audit (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  actor_id text NOT NULL,
  action text NOT NULL,
  target text,
  reason text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE FUNCTION hq_audit_append_only() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'HQ audit history is append-only';
END;
$$;

CREATE TRIGGER hq_audit_no_changes BEFORE UPDATE OR DELETE OR TRUNCATE ON hq_audit
FOR EACH STATEMENT EXECUTE FUNCTION hq_audit_append_only();
