ALTER TABLE listings
  ADD COLUMN utility_status text,
  ADD COLUMN fixed_stay_cents integer,
  ADD COLUMN fixed_stay_start_day integer,
  ADD COLUMN fixed_stay_end_day integer;

UPDATE listings
SET utility_status = CASE utilities_included WHEN true THEN 'included' WHEN false THEN 'not_included' END,
    fixed_stay_cents = (fixed_stay_price->>'cents')::integer,
    fixed_stay_start_day = (fixed_stay_price->>'startDay')::integer,
    fixed_stay_end_day = (fixed_stay_price->>'endDay')::integer
WHERE fixed_stay_price IS NOT NULL OR utilities_included IS NOT NULL;

ALTER TABLE listings
  ADD CONSTRAINT ck_listings_utility_status CHECK (utility_status IN ('included', 'partly_included', 'not_included')),
  ADD CONSTRAINT ck_listings_typed_fixed_price CHECK (
    (
      num_nonnulls(fixed_stay_cents, fixed_stay_start_day, fixed_stay_end_day) = 0
      AND num_nonnulls(price_night_cents, price_week_cents, price_month_cents) > 0
    ) OR (
      num_nonnulls(fixed_stay_cents, fixed_stay_start_day, fixed_stay_end_day) = 3
      AND fixed_stay_cents >= 0
      AND fixed_stay_start_day < fixed_stay_end_day
      AND num_nonnulls(price_night_cents, price_week_cents, price_month_cents) = 0
    )
  );

CREATE FUNCTION sync_listing_cost_compatibility() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF (CASE WHEN TG_OP = 'INSERT' THEN
       num_nonnulls(NEW.fixed_stay_cents, NEW.fixed_stay_start_day, NEW.fixed_stay_end_day) > 0
     ELSE ROW(NEW.fixed_stay_cents, NEW.fixed_stay_start_day, NEW.fixed_stay_end_day)
       IS DISTINCT FROM ROW(OLD.fixed_stay_cents, OLD.fixed_stay_start_day, OLD.fixed_stay_end_day)
     END) THEN
    NEW.fixed_stay_price := CASE WHEN NEW.fixed_stay_cents IS NOT NULL THEN
      jsonb_build_object('cents', NEW.fixed_stay_cents, 'startDay', NEW.fixed_stay_start_day, 'endDay', NEW.fixed_stay_end_day)
    END;
  ELSIF TG_OP = 'INSERT' OR NEW.fixed_stay_price IS DISTINCT FROM OLD.fixed_stay_price THEN
    NEW.fixed_stay_cents := (NEW.fixed_stay_price->>'cents')::integer;
    NEW.fixed_stay_start_day := (NEW.fixed_stay_price->>'startDay')::integer;
    NEW.fixed_stay_end_day := (NEW.fixed_stay_price->>'endDay')::integer;
  END IF;

  IF (CASE WHEN TG_OP = 'INSERT' THEN NEW.utility_status IS NOT NULL
     ELSE NEW.utility_status IS DISTINCT FROM OLD.utility_status END) THEN
    NEW.utilities_included := NEW.utility_status = 'included';
  ELSIF TG_OP = 'INSERT' OR NEW.utilities_included IS DISTINCT FROM OLD.utilities_included THEN
    NEW.utility_status := CASE NEW.utilities_included WHEN true THEN 'included' WHEN false THEN 'not_included' END;
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER listing_cost_compatibility
BEFORE INSERT OR UPDATE ON listings
FOR EACH ROW EXECUTE FUNCTION sync_listing_cost_compatibility();
