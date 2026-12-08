ALTER TABLE "users"
  ADD COLUMN "onboarding_profile_at" timestamptz,
  ADD COLUMN "house_rules_accepted_at" timestamptz,
  ADD COLUMN "onboarding_completed_at" timestamptz;
--> statement-breakpoint
-- Existing applications already contain an intentionally submitted profile.
UPDATE "users"
SET "onboarding_profile_at" = "join_requested_at"
WHERE "join_requested_at" IS NOT NULL AND btrim(coalesce("name", '')) <> ''
  AND length(btrim(coalesce("bio", ''))) >= 3;
--> statement-breakpoint
-- Keep previously verified, complete members in. Do not invent a House Rules acceptance.
UPDATE "users"
SET "onboarding_completed_at" = coalesce("id_checked_at", "updated_at")
WHERE "member_status" = 'member' AND "id_check_status" = 'verified'
  AND btrim(coalesce("name", '')) <> '' AND length(btrim(coalesce("bio", ''))) >= 3;
