ALTER TABLE "users" ADD COLUMN "profile_answers" jsonb DEFAULT '{}'::jsonb NOT NULL;
