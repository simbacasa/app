-- Replies, reports and "Former member" on stay reviews (docs/HOME_SHARING_EXPERIENCES.md).

-- Reviews stay when the person who wrote them deletes their account.
ALTER TABLE reviews ALTER COLUMN stay_id DROP NOT NULL, ALTER COLUMN author_id DROP NOT NULL;
--> statement-breakpoint
ALTER TABLE reviews
  ADD COLUMN reply text,
  ADD COLUMN replied_at timestamptz,
  ADD COLUMN hq_seen_at timestamptz,
  ADD COLUMN kept_end_day integer,
  ADD COLUMN kept_by_host boolean,
  ADD COLUMN kept_listing_id integer,
  ADD CONSTRAINT reviews_author_or_kept CHECK (author_id IS NOT NULL OR (kept_end_day IS NOT NULL AND kept_by_host IS NOT NULL));
--> statement-breakpoint
ALTER TABLE reports
  ADD COLUMN review_id integer REFERENCES reviews(id) ON DELETE SET NULL,
  ADD COLUMN stay_denied boolean NOT NULL DEFAULT false,
  ADD COLUMN writer_question text,
  ADD COLUMN writer_asked_at timestamptz,
  ADD COLUMN writer_side text;
--> statement-breakpoint
CREATE UNIQUE INDEX uq_reports_reporter_review ON reports (reporter_id, review_id);
