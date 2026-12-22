ALTER TABLE housing_requests ADD COLUMN match_notification_transport text
  CHECK (match_notification_transport IN ('email', 'telegram'));

ALTER TABLE match_notification_deliveries ADD COLUMN transport text NOT NULL DEFAULT 'telegram'
  CHECK (transport IN ('email', 'telegram'));

-- Keep deduplication history when one of several overlapping searches is deleted.
-- Member and listing removal still cascade through their existing foreign keys.
ALTER TABLE match_notification_items DROP CONSTRAINT IF EXISTS match_notification_items_request_id_fkey;
