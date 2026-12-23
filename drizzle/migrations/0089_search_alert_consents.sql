CREATE TABLE search_alert_consents (
  id serial PRIMARY KEY,
  member_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  -- Not a reference: the record stays when the search is deleted.
  request_id integer NOT NULL,
  mode text NOT NULL CHECK (mode IN ('instant', 'daily', 'off')),
  transport text CHECK (transport IN ('email', 'telegram', 'both')),
  wording text,
  source text NOT NULL CHECK (source IN ('settings', 'stop_link')),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT search_alert_consents_choice_check CHECK ((mode = 'off') = (transport IS NULL) AND (mode = 'off') = (wording IS NULL))
);
--> statement-breakpoint
CREATE INDEX idx_search_alert_consents_member ON search_alert_consents(member_id, created_at);
