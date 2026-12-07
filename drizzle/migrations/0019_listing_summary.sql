-- 7 Dec 2026 (Boris): a short description (up to 160 characters) that
-- visitors can see too. A separate field the host writes knowing it's public;
-- the full description stays members-only. Additive, empty for existing rows.
ALTER TABLE "listings" ADD COLUMN IF NOT EXISTS "summary" text;
