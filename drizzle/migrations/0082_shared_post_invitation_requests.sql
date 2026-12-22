CREATE TABLE shared_post_invitation_requests (
  id uuid PRIMARY KEY,
  offer_id integer REFERENCES listings(id) ON DELETE CASCADE,
  search_id integer REFERENCES housing_requests(id) ON DELETE CASCADE,
  owner_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  first_name text NOT NULL,
  email text NOT NULL,
  note text NOT NULL,
  token_digest text NOT NULL UNIQUE,
  status text NOT NULL DEFAULT 'unverified',
  expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT shared_invite_one_post CHECK (num_nonnulls(offer_id, search_id) = 1),
  CONSTRAINT shared_invite_status CHECK (status IN ('unverified', 'pending', 'sending', 'sent', 'declined'))
);
CREATE UNIQUE INDEX shared_invite_offer_email ON shared_post_invitation_requests(offer_id, email);
CREATE UNIQUE INDEX shared_invite_search_email ON shared_post_invitation_requests(search_id, email);
CREATE INDEX shared_invite_owner_status ON shared_post_invitation_requests(owner_id, status, created_at);
CREATE INDEX shared_invite_expiry ON shared_post_invitation_requests(expires_at);
