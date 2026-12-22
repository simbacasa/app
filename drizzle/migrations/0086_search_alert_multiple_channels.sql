ALTER TABLE housing_requests DROP CONSTRAINT housing_requests_match_notification_transport_check;
ALTER TABLE housing_requests ADD CONSTRAINT housing_requests_match_notification_transport_check
  CHECK (match_notification_transport IN ('email', 'telegram', 'both'));
