ALTER TABLE listings
  DROP CONSTRAINT ck_listings_has_price,
  ADD CONSTRAINT ck_listings_pricing_model CHECK (
    (
      fixed_stay_price IS NULL
      AND num_nonnulls(price_night_cents, price_week_cents, price_month_cents) > 0
    ) OR (
      fixed_stay_price IS NOT NULL
      AND num_nonnulls(price_night_cents, price_week_cents, price_month_cents) = 0
      AND jsonb_typeof(fixed_stay_price) = 'object'
      AND (fixed_stay_price ?& ARRAY['cents', 'startDay', 'endDay'])
      AND (fixed_stay_price->>'cents')::integer >= 0
      AND (fixed_stay_price->>'startDay')::integer < (fixed_stay_price->>'endDay')::integer
    )
  );
