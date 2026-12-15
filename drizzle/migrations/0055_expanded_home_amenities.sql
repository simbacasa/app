ALTER TABLE listings
  ADD COLUMN balcony boolean,
  ADD COLUMN bathtub boolean,
  ADD COLUMN washer boolean,
  ADD COLUMN dishwasher boolean,
  ADD COLUMN terrace boolean,
  ADD COLUMN garden boolean;

ALTER TABLE housing_requests ADD COLUMN preferred_amenities text[] NOT NULL DEFAULT '{}';
ALTER TABLE housing_requests ADD CONSTRAINT ck_housing_request_amenities CHECK (
  preferred_amenities <@ ARRAY['wifi','workspace','elevator','stepFreeEntrance','balcony','bathtub','washer','dishwasher','terrace','garden']::text[]
);

UPDATE listings SET
  balcony = CASE WHEN (property_details->'amenities') ? 'balcony' THEN true END,
  bathtub = CASE WHEN (property_details->'amenities') ? 'bathtub' THEN true END,
  washer = CASE WHEN (property_details->'amenities') ? 'washer' THEN true END,
  dishwasher = CASE WHEN (property_details->'amenities') ? 'dishwasher' THEN true END,
  terrace = CASE WHEN (property_details->'amenities') ? 'terrace' THEN true END,
  garden = CASE WHEN (property_details->'amenities') ? 'garden' THEN true END
WHERE property_details IS NOT NULL;

CREATE FUNCTION sync_expanded_listing_amenities() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'INSERT' OR NEW.property_details IS DISTINCT FROM OLD.property_details THEN
    NEW.balcony := coalesce((NEW.property_details->'featureFlags'->>'balcony')::boolean, CASE WHEN (NEW.property_details->'amenities') ? 'balcony' THEN true END);
    NEW.bathtub := coalesce((NEW.property_details->'featureFlags'->>'bathtub')::boolean, CASE WHEN (NEW.property_details->'amenities') ? 'bathtub' THEN true END);
    NEW.washer := coalesce((NEW.property_details->'featureFlags'->>'washer')::boolean, CASE WHEN (NEW.property_details->'amenities') ? 'washer' THEN true END);
    NEW.dishwasher := coalesce((NEW.property_details->'featureFlags'->>'dishwasher')::boolean, CASE WHEN (NEW.property_details->'amenities') ? 'dishwasher' THEN true END);
    NEW.terrace := coalesce((NEW.property_details->'featureFlags'->>'terrace')::boolean, CASE WHEN (NEW.property_details->'amenities') ? 'terrace' THEN true END);
    NEW.garden := coalesce((NEW.property_details->'featureFlags'->>'garden')::boolean, CASE WHEN (NEW.property_details->'amenities') ? 'garden' THEN true END);
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER expanded_listing_amenities
BEFORE INSERT OR UPDATE OF property_details ON listings
FOR EACH ROW EXECUTE FUNCTION sync_expanded_listing_amenities();
