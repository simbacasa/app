-- People can ask for an invitation with their Telegram account instead of an email address.
-- The account and the request go together: deleting one's account removes the request.
ALTER TABLE shared_post_invitation_requests
  ADD COLUMN requester_id text REFERENCES users(id) ON DELETE CASCADE,
  ALTER COLUMN email DROP NOT NULL,
  ALTER COLUMN token_digest DROP NOT NULL,
  ADD CONSTRAINT shared_invite_one_contact CHECK (num_nonnulls(email, requester_id) = 1);
--> statement-breakpoint
CREATE UNIQUE INDEX shared_invite_offer_requester ON shared_post_invitation_requests(offer_id, requester_id);
--> statement-breakpoint
CREATE UNIQUE INDEX shared_invite_search_requester ON shared_post_invitation_requests(search_id, requester_id);
--> statement-breakpoint
CREATE INDEX shared_invite_requester ON shared_post_invitation_requests(requester_id);
