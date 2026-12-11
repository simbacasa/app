ALTER TABLE housing_requests
  ADD COLUMN match_notification_mode text NOT NULL DEFAULT 'off'
    CHECK (match_notification_mode IN ('instant', 'daily', 'off')),
  ADD COLUMN match_notification_since bigint,
  ADD CONSTRAINT ck_match_notification_consent
    CHECK ((match_notification_mode = 'off') = (match_notification_since IS NULL));

ALTER TABLE listings ADD COLUMN match_changed_at bigint NOT NULL DEFAULT 0;

CREATE FUNCTION mark_listing_match_change() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    NEW.match_changed_at := (extract(epoch from clock_timestamp()) * 1000)::bigint;
  ELSIF ROW(NEW.status, NEW.location, NEW.currency, NEW.room_type, NEW.max_guests, NEW.min_nights, NEW.max_nights,
            NEW.pets_allowed, NEW.anmeldung, NEW.flinta_only, NEW.price_night_cents, NEW.price_week_cents,
            NEW.price_month_cents, NEW.fixed_stay_price, NEW.fixed_stay_cents, NEW.fixed_stay_start_day, NEW.fixed_stay_end_day)
    IS DISTINCT FROM ROW(OLD.status, OLD.location, OLD.currency, OLD.room_type, OLD.max_guests, OLD.min_nights, OLD.max_nights,
                         OLD.pets_allowed, OLD.anmeldung, OLD.flinta_only, OLD.price_night_cents, OLD.price_week_cents,
                         OLD.price_month_cents, OLD.fixed_stay_price, OLD.fixed_stay_cents, OLD.fixed_stay_start_day, OLD.fixed_stay_end_day)
  THEN
    NEW.match_changed_at := (extract(epoch from clock_timestamp()) * 1000)::bigint;
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER mark_listing_match_change
BEFORE INSERT OR UPDATE ON listings
FOR EACH ROW EXECUTE FUNCTION mark_listing_match_change();

CREATE TABLE match_notification_deliveries (
  id serial PRIMARY KEY,
  member_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  channel text NOT NULL CHECK (channel IN ('instant', 'digest')),
  delivery_day integer NOT NULL,
  state text NOT NULL CHECK (state IN ('uncertain', 'sent', 'retry')),
  retry_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_match_notification_deliveries_member
  ON match_notification_deliveries (member_id, channel, delivery_day);

CREATE TABLE match_notification_items (
  delivery_id integer NOT NULL REFERENCES match_notification_deliveries(id) ON DELETE CASCADE,
  request_id integer NOT NULL REFERENCES housing_requests(id) ON DELETE CASCADE,
  listing_id integer NOT NULL REFERENCES listings(id) ON DELETE CASCADE,
  quality text NOT NULL CHECK (quality IN ('exact', 'near')),
  PRIMARY KEY (delivery_id, request_id, listing_id)
);
