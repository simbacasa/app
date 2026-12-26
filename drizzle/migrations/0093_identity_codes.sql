-- Protected codes made from the name and birth date on a checked ID (src/lib/identity-code.ts).
-- They only answer one question: is this applicant someone we removed? The name and date themselves are never stored.
CREATE TABLE identity_codes (
  user_id text PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  person_code text NOT NULL,
  first_name_code text,
  last_name_code text,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT identity_codes_protected CHECK (person_code ~ '^[0-9a-f]{64}$'
    AND (first_name_code IS NULL OR first_name_code ~ '^[0-9a-f]{64}$')
    AND (last_name_code IS NULL OR last_name_code ~ '^[0-9a-f]{64}$'))
);
