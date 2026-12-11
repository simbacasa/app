CREATE TABLE IF NOT EXISTS publishing_extractions (
  id serial PRIMARY KEY,
  publisher_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  fingerprint text NOT NULL,
  expires_at timestamptz NOT NULL,
  pending boolean NOT NULL DEFAULT true,
  draft jsonb
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS idx_publishing_extractions_publisher ON publishing_extractions (publisher_id);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS idx_publishing_extractions_expiry ON publishing_extractions (expires_at);
