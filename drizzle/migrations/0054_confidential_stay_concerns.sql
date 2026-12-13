ALTER TABLE stay_feedback ADD COLUMN concern_only boolean NOT NULL DEFAULT false;
DROP INDEX uq_stay_feedback_stay_author;
CREATE UNIQUE INDEX uq_stay_feedback_stay_author ON stay_feedback (stay_id,author_id,concern_only);
