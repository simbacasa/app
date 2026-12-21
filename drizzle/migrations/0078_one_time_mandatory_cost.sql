ALTER TABLE listings ADD COLUMN one_time_mandatory_cost_cents integer
  CHECK (one_time_mandatory_cost_cents IS NULL OR one_time_mandatory_cost_cents > 0);
--> statement-breakpoint
CREATE OR REPLACE FUNCTION mark_listing_match_change() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    NEW.match_changed_at := (extract(epoch from clock_timestamp()) * 1000)::bigint;
  ELSIF ROW(NEW.status, NEW.location, NEW.currency, NEW.room_type, NEW.max_guests, NEW.min_nights, NEW.max_nights,
            NEW.pets_allowed, NEW.anmeldung, NEW.flinta_only, NEW.price_night_cents, NEW.price_week_cents,
            NEW.price_month_cents, NEW.mandatory_costs, NEW.utility_status, NEW.utilities_included, NEW.recurring_mandatory_cost, NEW.one_time_mandatory_cost_cents, NEW.fixed_stay_price, NEW.fixed_stay_cents, NEW.fixed_stay_start_day, NEW.fixed_stay_end_day)
    IS DISTINCT FROM ROW(OLD.status, OLD.location, OLD.currency, OLD.room_type, OLD.max_guests, OLD.min_nights, OLD.max_nights,
                         OLD.pets_allowed, OLD.anmeldung, OLD.flinta_only, OLD.price_night_cents, OLD.price_week_cents,
                         OLD.price_month_cents, OLD.mandatory_costs, OLD.utility_status, OLD.utilities_included, OLD.recurring_mandatory_cost, OLD.one_time_mandatory_cost_cents, OLD.fixed_stay_price, OLD.fixed_stay_cents, OLD.fixed_stay_start_day, OLD.fixed_stay_end_day)
  THEN
    NEW.match_changed_at := (extract(epoch from clock_timestamp()) * 1000)::bigint;
  END IF;
  RETURN NEW;
END;
$$;
