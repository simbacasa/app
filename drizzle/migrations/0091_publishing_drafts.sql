CREATE TABLE publishing_drafts (
  id uuid PRIMARY KEY,
  owner_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind text NOT NULL CHECK (kind IN ('offer', 'search')),
  snapshot jsonb CHECK (snapshot IS NULL OR jsonb_typeof(snapshot) = 'object'),
  version integer NOT NULL CHECK (version > 0),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX publishing_drafts_owner_active_idx
  ON publishing_drafts (owner_id, updated_at DESC) WHERE snapshot IS NOT NULL;
