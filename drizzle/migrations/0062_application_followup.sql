ALTER TABLE users ADD COLUMN application_followup_question text,
  ADD COLUMN application_followup_requested_at timestamptz,
  ADD COLUMN application_followup_answer text,
  ADD COLUMN application_followup_answered_at timestamptz;
