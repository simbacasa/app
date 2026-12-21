-- In flexible mode check_in and check_out bound the requested window.
-- A null duration preserves the existing specific-date model.
ALTER TABLE housing_requests ADD COLUMN flexible_duration jsonb;
