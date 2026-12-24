CREATE TABLE match_notification_edit_matches (
  request_id integer NOT NULL REFERENCES housing_requests(id) ON DELETE CASCADE,
  listing_id integer NOT NULL REFERENCES listings(id) ON DELETE CASCADE,
  consent_since bigint NOT NULL,
  PRIMARY KEY (listing_id, request_id)
);

CREATE INDEX idx_match_notification_edit_matches_request ON match_notification_edit_matches (request_id);
