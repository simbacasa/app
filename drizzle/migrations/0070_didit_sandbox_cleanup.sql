ALTER TABLE identity_provider_attempts ADD COLUMN evidence_cleanup_queued_at timestamptz;
ALTER TABLE deletion_cleanup DROP CONSTRAINT deletion_cleanup_kind_check;
ALTER TABLE deletion_cleanup ADD CONSTRAINT deletion_cleanup_kind_check
  CHECK (kind IN ('telegram_post', 'r2_object', 'didit_sandbox'));
