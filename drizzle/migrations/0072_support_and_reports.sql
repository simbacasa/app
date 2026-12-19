CREATE TABLE support_requests (
  id uuid PRIMARY KEY,
  account_id text REFERENCES users(id) ON DELETE CASCADE,
  reply_email text NOT NULL,
  topic text NOT NULL CHECK (topic IN ('general', 'account', 'technical', 'concern', 'feedback')),
  message text NOT NULL,
  context text CHECK (context IN ('application', 'identity', 'activation', 'membership')),
  status text NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'in-progress', 'resolved')),
  notes text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  notified_at timestamptz
);
CREATE INDEX idx_support_requests_date ON support_requests (created_at);

CREATE TABLE support_rate_limits (
  key text PRIMARY KEY,
  count integer NOT NULL,
  expires_at timestamptz NOT NULL
);
CREATE INDEX idx_support_rate_expiry ON support_rate_limits (expires_at);

ALTER TABLE reports
  ADD COLUMN reported_member_id text REFERENCES users(id) ON DELETE SET NULL,
  ADD COLUMN member_report boolean NOT NULL DEFAULT false,
  ADD COLUMN in_progress boolean NOT NULL DEFAULT false,
  ADD COLUMN internal_notes text NOT NULL DEFAULT '',
  ADD COLUMN notification_queued boolean NOT NULL DEFAULT false,
  ADD COLUMN notified_at timestamptz;
UPDATE reports r SET reported_member_id = l.host_id FROM listings l WHERE l.id = r.listing_id;
UPDATE reports r SET reported_member_id = s.seeker_id FROM housing_requests s WHERE s.id = r.request_id;
ALTER TABLE reports DROP CONSTRAINT report_one_target;
ALTER TABLE reports ADD CONSTRAINT report_one_target CHECK (
  (member_report AND num_nonnulls(listing_id, request_id) = 0)
  OR (NOT member_report AND num_nonnulls(listing_id, request_id) = 1)
);
CREATE UNIQUE INDEX uq_reports_member_reporter ON reports (reporter_id, reported_member_id) WHERE member_report;
