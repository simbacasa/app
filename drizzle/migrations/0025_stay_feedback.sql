-- Private feedback after a stay (Boris, 8 Dec 2026): host and guest each say
-- how it went. Only the SimbaCasa team sees it. Additive only.
CREATE TABLE IF NOT EXISTS "stay_feedback" (
  "id" serial PRIMARY KEY,
  "stay_id" integer NOT NULL REFERENCES "stays"("id") ON DELETE CASCADE,
  -- Deleting an account deletes the feedback they wrote.
  "author_id" text NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "role" text NOT NULL CHECK ("role" IN ('host', 'guest')),
  "mood" text NOT NULL CHECK ("mood" IN ('great', 'fine', 'not_right')),
  "note" text CHECK ("note" IS NULL OR char_length("note") <= 1000),
  "created_at" timestamp with time zone NOT NULL DEFAULT now(),
  "updated_at" timestamp with time zone NOT NULL DEFAULT now(),
  -- "Something wasn't right" opens a flag for the team until someone handles it.
  "flag_open" boolean NOT NULL DEFAULT false,
  "handled_by" text REFERENCES "users"("id") ON DELETE SET NULL,
  "handled_at" timestamp with time zone
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "uq_stay_feedback_stay_author" ON "stay_feedback" ("stay_id", "author_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_stay_feedback_created" ON "stay_feedback" ("created_at");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_stay_feedback_open" ON "stay_feedback" ("flag_open") WHERE "flag_open";
