-- Apply only to the independently verified staging database.
-- Creates labelled, fictional searches without emitting application events.
BEGIN;
SELECT pg_advisory_xact_lock(hashtext('simbacasa-staging-berlin-searches'));

INSERT INTO users (id, email, name, member_status, id_check_status, id_checked_at,
  community_activation_required, account_email_required, onboarding_profile_at,
  house_rules_accepted_at, onboarding_completed_at)
VALUES
  ('demo_staging_berlin_noor', 'noor.staging@example.invalid', 'Noor (demo)', 'member', 'verified', now(), false, false, now(), now(), now()),
  ('demo_staging_berlin_lea', 'lea.staging@example.invalid', 'Lea (demo)', 'member', 'verified', now(), false, false, now(), now(), now()),
  ('demo_staging_berlin_sam', 'sam.staging@example.invalid', 'Sam (demo)', 'member', 'verified', now(), false, false, now(), now(), now())
ON CONFLICT (id) DO NOTHING;

WITH fixtures (seeker_id, note, days_ahead, stay_days, budget, room_type) AS (
  VALUES
    ('demo_staging_berlin_noor', 'Fictional staging demo · Looking for a room near friends in Wedding.', 8, 14, 4500, 'shared'),
    ('demo_staging_berlin_lea', 'Fiktives Staging-Beispiel · Suche eine kleine Wohnung für ein Projekt in Berlin.', 14, 24, 6800, 'whole_flat'),
    ('demo_staging_berlin_sam', 'Fictional staging demo · Looking for a quiet room or flat with a desk in Berlin.', 21, 20, 5500, 'either')
), base AS (
  SELECT (now() AT TIME ZONE 'Europe/Berlin')::date - DATE '1970-01-01' AS today,
    floor(extract(epoch FROM now()) * 1000)::bigint AS timestamp_ms
), inserted AS (
  INSERT INTO housing_requests (seeker_id, city, country, currency, city_lat, city_lng, note, check_in, check_out,
    max_budget_cents, budget_period, room_type, guests, status, availability_confirmed_at, created_at, updated_at)
  SELECT f.seeker_id, 'Berlin', 'DE', 'EUR', 52.52, 13.405, f.note,
    b.today + f.days_ahead, b.today + f.days_ahead + f.stay_days, f.budget, 'night', f.room_type, 1, 'open',
    now(), b.timestamp_ms, b.timestamp_ms
  FROM fixtures f CROSS JOIN base b
  WHERE NOT EXISTS (SELECT 1 FROM housing_requests r WHERE r.seeker_id = f.seeker_id)
  RETURNING id, check_in, check_out
)
INSERT INTO housing_request_periods (request_id, kind, ordinal, start_day, end_day)
SELECT id, 'requested', 1, check_in, check_out FROM inserted;
COMMIT;
