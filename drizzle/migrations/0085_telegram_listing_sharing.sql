-- Optional Telegram sharing. Existing posts have no consent.
ALTER TABLE listings ADD COLUMN share_on_telegram boolean NOT NULL DEFAULT false;
ALTER TABLE housing_requests ADD COLUMN share_on_telegram boolean NOT NULL DEFAULT false;
