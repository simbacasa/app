ALTER TABLE membership_declarations
  ADD COLUMN IF NOT EXISTS account_user_id text REFERENCES users(id) ON DELETE SET NULL;
