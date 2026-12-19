ALTER TABLE reports
  ALTER COLUMN listing_id DROP NOT NULL,
  ADD COLUMN request_id integer REFERENCES housing_requests(id) ON DELETE CASCADE,
  ADD COLUMN category text,
  ADD CONSTRAINT report_one_target CHECK (num_nonnulls(listing_id, request_id) = 1),
  ADD CONSTRAINT report_category_matches_target CHECK (
    category IS NULL
    OR (listing_id IS NOT NULL AND category IN ('scam', 'no_permission', 'commercial_offer', 'unfair_price', 'other'))
    OR (request_id IS NOT NULL AND category IN ('scam', 'misleading_search', 'commercial_search', 'inappropriate_search', 'other'))
  ),
  ADD CONSTRAINT report_other_requires_details CHECK (category IS DISTINCT FROM 'other' OR reason ~ '[^[:space:]]');
--> statement-breakpoint
CREATE UNIQUE INDEX uq_reports_reporter_request ON reports(reporter_id, request_id);
--> statement-breakpoint
CREATE INDEX idx_reports_category_date ON reports(category, created_at);
