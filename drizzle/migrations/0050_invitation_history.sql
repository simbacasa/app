ALTER TABLE users ADD COLUMN IF NOT EXISTS invitation_history_hidden boolean NOT NULL DEFAULT false;
ALTER TABLE users ADD COLUMN IF NOT EXISTS invitation_notice_claimed_at timestamptz;

-- Existing completed referrals remain in history without sending a launch backlog.
UPDATE users SET invitation_notice_claimed_at = onboarding_completed_at
WHERE invited_by_id IS NOT NULL AND onboarding_completed_at IS NOT NULL
  AND invitation_notice_claimed_at IS NULL;
