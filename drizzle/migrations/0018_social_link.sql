-- 7 Dec 2026 (Boris): optional Instagram / social profile link on a member's
-- profile, shown only to approved members. Additive.
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "social_url" text;
