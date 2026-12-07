-- Sprint 1, P0-G (7 Dec 2026): account deletion that also cleans up outside
-- the database. Additive / relaxing only; no data is removed by this file.
--
-- 1. Reports someone filed are moderation records: when the reporter deletes
--    their account the report stays, with the reporter anonymised (set null),
--    instead of disappearing with them.
ALTER TABLE "reports" ALTER COLUMN "reporter_id" DROP NOT NULL;
--> statement-breakpoint
DO $$
DECLARE fk text;
BEGIN
  SELECT con.conname INTO fk
  FROM pg_constraint con
  JOIN pg_attribute att ON att.attrelid = con.conrelid AND att.attnum = ANY (con.conkey)
  WHERE con.conrelid = 'reports'::regclass AND con.contype = 'f' AND att.attname = 'reporter_id';
  IF fk IS NOT NULL THEN
    EXECUTE format('ALTER TABLE "reports" DROP CONSTRAINT %I', fk);
  END IF;
  ALTER TABLE "reports" ADD CONSTRAINT "reports_reporter_id_users_id_fk"
    FOREIGN KEY ("reporter_id") REFERENCES "users"("id") ON DELETE SET NULL;
END $$;
--> statement-breakpoint
-- 2. Work left to do outside the database after an account is deleted: group
--    posts to take down and stored files (listing photos, avatar, ID images)
--    to delete. Holds only storage keys and post keys, never personal data.
--    Retried by the daily cron until done.
CREATE TABLE IF NOT EXISTS "deletion_cleanup" (
  "id" serial PRIMARY KEY,
  "kind" text NOT NULL CHECK ("kind" IN ('telegram_post', 'r2_object')),
  "ref" text NOT NULL,
  -- For r2_object: "photos" (public bucket) or "id" (private ID bucket).
  "bucket" text CHECK ("bucket" IS NULL OR "bucket" IN ('photos', 'id')),
  "attempts" integer NOT NULL DEFAULT 0,
  "last_error" text,
  "created_at" timestamptz NOT NULL DEFAULT now(),
  "done_at" timestamptz
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_deletion_cleanup_open" ON "deletion_cleanup" ("done_at") WHERE "done_at" IS NULL;
