CREATE TABLE membership_support_contacts (
  user_id text PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  requested_at timestamptz NOT NULL DEFAULT now(),
  contacted_at timestamptz
);
