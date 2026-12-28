-- A guest names the home they stay in and the host confirms it (docs/HOME_SHARING_EXPERIENCES.md).
-- An unconfirmed stay lives here, so it can never count as a stay or be reviewed.
CREATE TABLE stay_claims (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  guest_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  host_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  listing_id integer REFERENCES listings(id) ON DELETE SET NULL,
  listing_title text NOT NULL,
  periods jsonb NOT NULL,
  answer text CONSTRAINT stay_claims_answer CHECK (answer IN ('confirmed', 'declined')),
  answered_by text CONSTRAINT stay_claims_answered_by CHECK (answered_by IN ('host', 'team')),
  answered_at timestamptz,
  arrangement_id uuid,
  team_asked_at timestamptz,
  team_note text,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT stay_claims_two_people CHECK (guest_id <> host_id),
  CONSTRAINT stay_claims_whole_answer CHECK ((answer IS NULL) = (answered_by IS NULL) AND (answer IS NULL) = (answered_at IS NULL))
);
--> statement-breakpoint
CREATE INDEX idx_stay_claims_host ON stay_claims (host_id);
--> statement-breakpoint
CREATE INDEX idx_stay_claims_guest ON stay_claims (guest_id);
--> statement-breakpoint

-- "Did you find someone?", asked once when the last dates of a post have passed and nobody recorded anything.
CREATE TABLE post_outcomes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  listing_id integer UNIQUE REFERENCES listings(id) ON DELETE CASCADE,
  request_id integer UNIQUE REFERENCES housing_requests(id) ON DELETE CASCADE,
  start_day integer NOT NULL,
  end_day integer NOT NULL,
  answer text CONSTRAINT post_outcomes_answer CHECK (answer IN ('yes', 'no')),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT post_outcomes_one_post CHECK (num_nonnulls(listing_id, request_id) = 1),
  CONSTRAINT post_outcomes_order CHECK (end_day > start_day)
);
--> statement-breakpoint
CREATE INDEX idx_post_outcomes_user ON post_outcomes (user_id);
