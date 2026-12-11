ALTER TABLE listings
  DROP CONSTRAINT listings_paused_reason_check,
  ADD CONSTRAINT listings_paused_reason_check CHECK (paused_reason IN ('confirmation', 'pricing_review'));
