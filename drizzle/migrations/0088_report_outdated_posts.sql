ALTER TABLE reports DROP CONSTRAINT report_category_matches_target;
--> statement-breakpoint
ALTER TABLE reports ADD CONSTRAINT report_category_matches_target CHECK (
  category IS NULL
  OR (listing_id IS NOT NULL AND category IN ('scam', 'outdated', 'no_permission', 'commercial_offer', 'unfair_price', 'other'))
  OR (request_id IS NOT NULL AND category IN ('scam', 'outdated', 'misleading_search', 'commercial_search', 'inappropriate_search', 'other'))
);
