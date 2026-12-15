ALTER TABLE users ADD COLUMN IF NOT EXISTS account_email text;
--> statement-breakpoint
ALTER TABLE users ADD COLUMN IF NOT EXISTS account_email_verified_at timestamptz;
--> statement-breakpoint
ALTER TABLE users ADD COLUMN IF NOT EXISTS account_email_required boolean NOT NULL DEFAULT false;
--> statement-breakpoint
UPDATE users SET account_email_required = true
WHERE onboarding_completed_at IS NULL AND (member_status <> 'member' OR id_check_status <> 'verified');
--> statement-breakpoint
ALTER TABLE users ALTER COLUMN account_email_required SET DEFAULT true;
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS users_account_email_unique ON users (account_email);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS account_email_challenges (
  user_id text PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  email text NOT NULL,
  token_hash text NOT NULL UNIQUE,
  issued_at timestamptz NOT NULL,
  expires_at timestamptz NOT NULL
);
