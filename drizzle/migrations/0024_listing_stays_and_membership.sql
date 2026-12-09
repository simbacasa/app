-- When a partial stay starts, so the listing's other dates stay available.
-- (The membership-expiry columns once planned here were dropped on 8 Dec 2026:
-- posts stay up until their dates pass. Why: docs/DECISIONS.md.)
ALTER TABLE "stays" ADD COLUMN IF NOT EXISTS "starts_on" integer;
