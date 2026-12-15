ALTER TABLE users ADD COLUMN website_language text CHECK (website_language IN ('en', 'de'));
ALTER TABLE users ADD COLUMN telegram_language text CHECK (telegram_language IN ('en', 'de'));
