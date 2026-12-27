-- What happens after a match (docs/HOME_SHARING_EXPERIENCES.md and docs/STAY_FEEDBACK.md).

-- Concerns stay with the team when one of the two members deletes their account.
ALTER TABLE stay_feedback ALTER COLUMN stay_id DROP NOT NULL;
--> statement-breakpoint
ALTER TABLE stay_feedback ALTER COLUMN author_id DROP NOT NULL;
--> statement-breakpoint
ALTER TABLE stay_feedback ADD COLUMN kept_details jsonb;
--> statement-breakpoint
-- One check-in per person and stay, as before. Concerns can be written as often as needed.
DROP INDEX uq_stay_feedback_stay_author;
--> statement-breakpoint
CREATE UNIQUE INDEX uq_stay_feedback_stay_author ON stay_feedback (stay_id, author_id) WHERE NOT concern_only;
--> statement-breakpoint
CREATE INDEX idx_stay_feedback_concerns ON stay_feedback (stay_id, author_id) WHERE concern_only;
--> statement-breakpoint

ALTER TABLE stays
  ADD COLUMN cancelled_by text CONSTRAINT stays_cancelled_by CHECK (cancelled_by IN ('host', 'guest')),
  ADD COLUMN host_denied_at timestamptz,
  ADD COLUMN guest_denied_at timestamptz,
  ADD COLUMN hq_confirmed_at timestamptz;
--> statement-breakpoint
-- One of the two says the stay didn't take place, and HQ hasn't said it counts.
ALTER TABLE stays ADD COLUMN denied boolean NOT NULL GENERATED ALWAYS AS
  (hq_confirmed_at IS NULL AND (host_denied_at IS NOT NULL OR guest_denied_at IS NOT NULL)) STORED;
--> statement-breakpoint

-- The nights a stay took out of the home's availability. They leave this table when the host puts them back.
CREATE TABLE stay_offer_nights (
  id serial PRIMARY KEY,
  stay_id integer NOT NULL REFERENCES stays(id) ON DELETE CASCADE,
  start_day integer NOT NULL,
  end_day integer NOT NULL,
  CONSTRAINT stay_offer_nights_order CHECK (end_day > start_day)
);
--> statement-breakpoint
CREATE INDEX idx_stay_offer_nights_stay ON stay_offer_nights (stay_id);
--> statement-breakpoint
INSERT INTO stay_offer_nights (stay_id, start_day, end_day)
SELECT id, starts_on, ends_on FROM stays WHERE listing_id IS NOT NULL AND arrangement_id IS NOT NULL AND ends_on > starts_on;
