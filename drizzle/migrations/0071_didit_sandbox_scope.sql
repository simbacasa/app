ALTER TABLE identity_provider_attempts
  ADD COLUMN provider_application_id uuid,
  ADD COLUMN hosted_start_key text;
