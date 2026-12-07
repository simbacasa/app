-- Every time an admin opens someone's ID photos (the admin page's ID check
-- list), one row: who looked, at whose, when. Deleted with the person whose
-- ID it was; kept, without the name, if the admin's account goes.
CREATE TABLE IF NOT EXISTS "id_check_views" (
  "id" serial PRIMARY KEY,
  "admin_id" text REFERENCES "users"("id") ON DELETE SET NULL,
  "subject_id" text NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "viewed_at" timestamptz NOT NULL DEFAULT now()
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_id_check_views_subject" ON "id_check_views" ("subject_id", "viewed_at");
