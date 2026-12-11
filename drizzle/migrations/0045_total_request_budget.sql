ALTER TABLE housing_requests
  ADD COLUMN budget_start_day integer,
  ADD COLUMN budget_end_day integer;

-- Earlier branch builds could write the total unit before anchor columns existed.
-- Adopt it only if the stored search still has one intact, unambiguous period.
UPDATE housing_requests
SET budget_start_day = check_in, budget_end_day = check_out
WHERE budget_period = 'total'
  AND coalesce(covered_periods, '[]'::jsonb) = '[]'::jsonb
  AND (requested_periods IS NULL OR requested_periods =
    jsonb_build_array(jsonb_build_object('startDay', check_in, 'endDay', check_out)));

ALTER TABLE housing_requests ADD CONSTRAINT ck_requests_budget_period CHECK (
  (budget_period IS NULL OR budget_period IN ('night', 'week', 'month', 'total'))
  AND (
    (budget_period = 'total' AND budget_start_day IS NOT NULL AND budget_end_day IS NOT NULL
      AND budget_end_day > budget_start_day)
    OR (budget_period IS DISTINCT FROM 'total' AND budget_start_day IS NULL AND budget_end_day IS NULL)
  )
);