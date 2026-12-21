ALTER TABLE listings ADD COLUMN open_ended_start_day integer;
ALTER TABLE housing_requests ALTER COLUMN check_out DROP NOT NULL;
ALTER TABLE housing_requests ADD COLUMN open_ended_minimum_nights integer;
ALTER TABLE housing_requests ADD CONSTRAINT ck_open_search_minimum
  CHECK (open_ended_minimum_nights IS NULL OR (check_out IS NULL AND open_ended_minimum_nights > 0));
ALTER TABLE housing_requests ADD CONSTRAINT ck_open_search_not_flexible_length
  CHECK (check_out IS NOT NULL OR flexible_duration IS NULL);

-- An open-ended search has no synthetic requested-period record.
CREATE OR REPLACE FUNCTION sync_request_period_records() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  DELETE FROM housing_request_periods WHERE request_id = NEW.id;
  INSERT INTO housing_request_periods (request_id, kind, ordinal, start_day, end_day)
  SELECT NEW.id, source.kind, entries.ordinality, (entries.period->>'startDay')::integer,
         (entries.period->>'endDay')::integer
  FROM (VALUES
    ('requested', CASE WHEN NEW.check_out IS NULL THEN '[]'::jsonb
      ELSE coalesce(NEW.requested_periods, jsonb_build_array(
        jsonb_build_object('startDay', NEW.check_in, 'endDay', NEW.check_out))) END),
    ('covered', coalesce(NEW.covered_periods, '[]'::jsonb))
  ) AS source(kind, periods)
  CROSS JOIN LATERAL jsonb_array_elements(source.periods) WITH ORDINALITY AS entries(period, ordinality);
  RETURN NEW;
END;
$$;
