-- A title in the seeker's own words. Without one, cards say what they look for and where.
ALTER TABLE housing_requests ADD COLUMN title text;
