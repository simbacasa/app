ALTER TABLE contact_reveals
  ADD COLUMN member_id text REFERENCES users(id) ON DELETE CASCADE,
  DROP CONSTRAINT contact_reveal_one_post,
  ADD CONSTRAINT contact_reveal_one_target CHECK (num_nonnulls(listing_id, request_id, member_id) = 1);
