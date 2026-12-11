ALTER TABLE listings
  ADD COLUMN furnishing text CHECK (furnishing IN ('Furnished', 'Partly furnished', 'Unfurnished')),
  ADD COLUMN wifi boolean,
  ADD COLUMN workspace boolean,
  ADD COLUMN elevator boolean,
  ADD COLUMN step_free_entrance boolean,
  DROP CONSTRAINT ck_listings_shared,
  ADD CONSTRAINT ck_listings_shared CHECK (room_type = 'shared' OR flatmate_count IS NULL);

UPDATE listings SET
  furnishing = CASE WHEN property_details->>'furnishing' IN ('Furnished', 'Partly furnished', 'Unfurnished')
    THEN property_details->>'furnishing' END,
  wifi = CASE WHEN (property_details->'amenities') ? 'wifi' THEN true END,
  workspace = CASE WHEN (property_details->'amenities') ? 'workspace' THEN true END,
  elevator = CASE WHEN (property_details->'amenities') ? 'elevator' THEN true END,
  step_free_entrance = CASE WHEN (property_details->'amenities') ? 'stepFreeEntrance' THEN true END
WHERE property_details IS NOT NULL;

-- Accept writes from older application versions that only know the JSON mirror.
CREATE FUNCTION sync_legacy_listing_features() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'INSERT' OR NEW.property_details IS DISTINCT FROM OLD.property_details THEN
    NEW.furnishing := NEW.property_details->>'furnishing';
    NEW.wifi := coalesce((NEW.property_details->'featureFlags'->>'wifi')::boolean,
      CASE WHEN (NEW.property_details->'amenities') ? 'wifi' THEN true END);
    NEW.workspace := coalesce((NEW.property_details->'featureFlags'->>'workspace')::boolean,
      CASE WHEN (NEW.property_details->'amenities') ? 'workspace' THEN true END);
    NEW.elevator := coalesce((NEW.property_details->'featureFlags'->>'elevator')::boolean,
      CASE WHEN (NEW.property_details->'amenities') ? 'elevator' THEN true END);
    NEW.step_free_entrance := coalesce((NEW.property_details->'featureFlags'->>'stepFreeEntrance')::boolean,
      CASE WHEN (NEW.property_details->'amenities') ? 'stepFreeEntrance' THEN true END);
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER legacy_listing_features
BEFORE INSERT OR UPDATE OF property_details ON listings
FOR EACH ROW EXECUTE FUNCTION sync_legacy_listing_features();
