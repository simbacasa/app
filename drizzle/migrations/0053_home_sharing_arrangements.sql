ALTER TABLE stays ADD COLUMN arrangement_id uuid;
ALTER TABLE stays ADD COLUMN cancelled_at timestamptz;
CREATE INDEX idx_stays_arrangement ON stays (arrangement_id) WHERE arrangement_id IS NOT NULL;
ALTER TABLE reviews ADD COLUMN arrangement_id uuid;
ALTER TABLE reviews ADD COLUMN answers jsonb;
ALTER TABLE reviews ADD COLUMN recommendation text;
ALTER TABLE reviews ADD COLUMN published_at timestamptz;
ALTER TABLE reviews ADD COLUMN hidden_at timestamptz;
ALTER TABLE reviews ADD CONSTRAINT reviews_arrangement_payload CHECK (
  arrangement_id IS NULL OR (
    answers IS NOT NULL AND jsonb_typeof(answers) = 'array'
    AND jsonb_array_length(answers) = 4
    AND recommendation IS NOT NULL AND recommendation IN ('absolutely', 'maybe', 'no')
  )
);
CREATE UNIQUE INDEX uq_reviews_arrangement_author ON reviews (arrangement_id, author_id);
