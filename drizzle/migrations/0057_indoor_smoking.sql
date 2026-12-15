ALTER TABLE listings ADD COLUMN smoking_indoors boolean;

UPDATE listings
SET smoking_indoors = CASE property_details->>'smoking'
  WHEN 'Allowed' THEN true
  WHEN 'Not allowed' THEN false
END
WHERE property_details->>'smoking' IN ('Allowed', 'Not allowed');
