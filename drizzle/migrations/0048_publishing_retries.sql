CREATE TABLE publication_attempts (
  user_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  attempt_id uuid NOT NULL,
  kind text NOT NULL CHECK (kind IN ('offer', 'search')),
  post_id integer NOT NULL,
  PRIMARY KEY (user_id, attempt_id, kind)
);
