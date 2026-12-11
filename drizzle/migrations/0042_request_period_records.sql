CREATE TABLE housing_request_periods (
  request_id integer NOT NULL REFERENCES housing_requests(id) ON DELETE CASCADE,
  kind text NOT NULL CHECK (kind IN ('requested', 'covered')),
  ordinal integer NOT NULL CHECK (ordinal >= 1),
  start_day integer NOT NULL,
  end_day integer NOT NULL CHECK (end_day > start_day),
  PRIMARY KEY (request_id, kind, ordinal)
);

-- A null legacy value means the original scalar period. An empty array
-- represents a fully covered search and must not recreate that scalar period.
CREATE FUNCTION sync_request_period_records() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  DELETE FROM housing_request_periods WHERE request_id = NEW.id;
  INSERT INTO housing_request_periods (request_id, kind, ordinal, start_day, end_day)
  SELECT NEW.id, source.kind, entries.ordinality, (entries.period->>'startDay')::integer,
         (entries.period->>'endDay')::integer
  FROM (VALUES
    ('requested', coalesce(NEW.requested_periods, jsonb_build_array(
      jsonb_build_object('startDay', NEW.check_in, 'endDay', NEW.check_out)))),
    ('covered', coalesce(NEW.covered_periods, '[]'::jsonb))
  ) AS source(kind, periods)
  CROSS JOIN LATERAL jsonb_array_elements(source.periods) WITH ORDINALITY AS entries(period, ordinality);
  RETURN NEW;
END;
$$;

CREATE TRIGGER request_period_compatibility
AFTER INSERT OR UPDATE OF requested_periods, covered_periods, check_in, check_out ON housing_requests
FOR EACH ROW EXECUTE FUNCTION sync_request_period_records();

UPDATE housing_requests SET requested_periods = requested_periods;
