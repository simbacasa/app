-- How long data is kept. The periods live in src/lib/data-retention-policy.ts.

-- Contract emails outlive the account they were sent to. Nothing else of the account is kept here.
CREATE TABLE kept_contract_emails (
  key text PRIMARY KEY,
  kind text NOT NULL,
  recipient text NOT NULL,
  subject text NOT NULL,
  body text NOT NULL,
  sent_at timestamptz NOT NULL
);
CREATE INDEX kept_contract_emails_sent_idx ON kept_contract_emails (sent_at);

-- Every account starts as "seen today", so nobody is overdue because the date is new.
ALTER TABLE users
  ADD COLUMN last_seen_at timestamptz NOT NULL DEFAULT now(),
  ADD COLUMN inactivity_warned_at timestamptz;

ALTER TABLE support_requests ADD COLUMN resolved_at timestamptz;
UPDATE support_requests SET resolved_at = now() WHERE status = 'resolved';

-- When a post ended. updated_at can't tell: a post that runs out keeps the date of its last edit.
ALTER TABLE listings ADD COLUMN ended_at timestamptz;
ALTER TABLE housing_requests ADD COLUMN ended_at timestamptz;
UPDATE listings SET ended_at = now() WHERE status IN ('taken', 'archived');
UPDATE housing_requests SET ended_at = now() WHERE status IN ('found', 'closed', 'expired');

CREATE FUNCTION record_post_end() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.status IN ('taken', 'archived', 'found', 'closed', 'expired') THEN
    NEW.ended_at := coalesce(NEW.ended_at, now());
  ELSE
    NEW.ended_at := NULL;
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER listings_record_end BEFORE INSERT OR UPDATE OF status ON listings
FOR EACH ROW EXECUTE FUNCTION record_post_end();
CREATE TRIGGER housing_requests_record_end BEFORE INSERT OR UPDATE OF status ON housing_requests
FOR EACH ROW EXECUTE FUNCTION record_post_end();

-- A report stays when its post is deleted. It then points to no post.
ALTER TABLE reports
  DROP CONSTRAINT reports_listing_id_listings_id_fk,
  DROP CONSTRAINT reports_request_id_fkey,
  DROP CONSTRAINT report_one_target,
  DROP CONSTRAINT report_category_matches_target,
  ADD CONSTRAINT reports_listing_id_listings_id_fk FOREIGN KEY (listing_id) REFERENCES listings(id) ON DELETE SET NULL,
  ADD CONSTRAINT reports_request_id_fkey FOREIGN KEY (request_id) REFERENCES housing_requests(id) ON DELETE SET NULL,
  ADD CONSTRAINT report_one_target CHECK (num_nonnulls(listing_id, request_id) <= CASE WHEN member_report THEN 0 ELSE 1 END),
  ADD CONSTRAINT report_category_matches_target CHECK (category IS NULL
    OR (request_id IS NULL AND category IN ('scam', 'outdated', 'no_permission', 'commercial_offer', 'unfair_price', 'other'))
    OR (listing_id IS NULL AND category IN ('scam', 'outdated', 'misleading_search', 'commercial_search', 'inappropriate_search', 'other')));
UPDATE reports r SET reported_member_id = l.host_id FROM listings l
  WHERE r.listing_id = l.id AND r.reported_member_id IS NULL;
UPDATE reports r SET reported_member_id = s.seeker_id FROM housing_requests s
  WHERE r.request_id = s.id AND r.reported_member_id IS NULL;

-- HQ history stays append-only, except that entries past their three years can be deleted.
-- The date is checked here as well, so no code can remove a newer entry.
DROP TRIGGER hq_audit_no_changes ON hq_audit;
CREATE TRIGGER hq_audit_no_changes BEFORE UPDATE OR TRUNCATE ON hq_audit
FOR EACH STATEMENT EXECUTE FUNCTION hq_audit_append_only();
CREATE FUNCTION hq_audit_keep_three_years() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF OLD.created_at >= (date_trunc('year', now() AT TIME ZONE 'Europe/Berlin') - interval '3 years') AT TIME ZONE 'Europe/Berlin' THEN
    RAISE EXCEPTION 'HQ audit history is kept for three years';
  END IF;
  RETURN OLD;
END;
$$;
CREATE TRIGGER hq_audit_kept BEFORE DELETE ON hq_audit
FOR EACH ROW EXECUTE FUNCTION hq_audit_keep_three_years();
