ALTER TABLE users ADD COLUMN IF NOT EXISTS invitations_disabled boolean NOT NULL DEFAULT false;
