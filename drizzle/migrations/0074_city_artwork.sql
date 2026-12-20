CREATE TABLE city_artwork_jobs (
  city_key text PRIMARY KEY,
  name text NOT NULL,
  country text NOT NULL,
  lat real NOT NULL,
  lng real NOT NULL,
  state text NOT NULL DEFAULT 'queued' CHECK (state IN ('queued', 'running', 'ready', 'failed')),
  attempts integer NOT NULL DEFAULT 0,
  next_attempt_at timestamptz NOT NULL DEFAULT now(),
  lease uuid,
  error text,
  active_version uuid
);
CREATE TABLE city_artwork_versions (
  id uuid PRIMARY KEY,
  city_key text NOT NULL CONSTRAINT city_artwork_versions_city_key_city_artwork_jobs_city_key_fk REFERENCES city_artwork_jobs(city_key),
  artwork bytea NOT NULL,
  origin text NOT NULL CHECK (origin IN ('generated', 'manual')),
  created_at timestamptz NOT NULL DEFAULT now(),
  reviewed_at timestamptz
);
ALTER TABLE city_artwork_jobs ADD CONSTRAINT city_artwork_jobs_active_version_city_artwork_versions_id_fk FOREIGN KEY (active_version) REFERENCES city_artwork_versions(id);
CREATE TABLE city_artwork_budget (
  period text PRIMARY KEY,
  attempts integer NOT NULL
);
