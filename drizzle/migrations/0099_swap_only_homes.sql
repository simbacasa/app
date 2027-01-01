-- A home can be offered only as a swap. It then has places to swap to, no rent and no costs.
ALTER TABLE listings ADD COLUMN swap_only boolean NOT NULL DEFAULT false;
--> statement-breakpoint
ALTER TABLE listings DROP CONSTRAINT ck_listings_pricing_model;
--> statement-breakpoint
ALTER TABLE listings ADD CONSTRAINT ck_listings_pricing_model CHECK ((
  swap_only AND swap_destination IS NOT NULL AND fixed_stay_price IS NULL
  AND num_nonnulls(price_night_cents, price_week_cents, price_month_cents) = 0
) OR (
  NOT swap_only AND fixed_stay_price IS NULL
  AND num_nonnulls(price_night_cents, price_week_cents, price_month_cents) > 0
) OR (
  NOT swap_only AND fixed_stay_price IS NOT NULL
  AND num_nonnulls(price_night_cents, price_week_cents, price_month_cents) = 0
  AND jsonb_typeof(fixed_stay_price) = 'object'
  AND (fixed_stay_price ?& ARRAY['cents', 'startDay', 'endDay'])
  AND (fixed_stay_price->>'cents')::integer >= 0
  AND (fixed_stay_price->>'startDay')::integer < (fixed_stay_price->>'endDay')::integer
));
--> statement-breakpoint
ALTER TABLE listings DROP CONSTRAINT ck_listings_typed_fixed_price;
--> statement-breakpoint
ALTER TABLE listings ADD CONSTRAINT ck_listings_typed_fixed_price CHECK ((
  num_nonnulls(fixed_stay_cents, fixed_stay_start_day, fixed_stay_end_day) = 0
  AND (swap_only OR num_nonnulls(price_night_cents, price_week_cents, price_month_cents) > 0)
) OR (
  num_nonnulls(fixed_stay_cents, fixed_stay_start_day, fixed_stay_end_day) = 3
  AND fixed_stay_cents >= 0 AND fixed_stay_start_day < fixed_stay_end_day
  AND num_nonnulls(price_night_cents, price_week_cents, price_month_cents) = 0
  AND NOT swap_only
));
