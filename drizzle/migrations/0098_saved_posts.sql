-- Members keep homes and searches they like. Only they see their list.
-- When a post is deleted the row stays without it, so the list can say that it was removed.
CREATE TABLE saved_posts (
  id serial PRIMARY KEY,
  user_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind text NOT NULL,
  listing_id integer REFERENCES listings(id) ON DELETE SET NULL,
  request_id integer REFERENCES housing_requests(id) ON DELETE SET NULL,
  saved_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT saved_post_kind CHECK (
    (kind = 'offer' AND request_id IS NULL) OR (kind = 'search' AND listing_id IS NULL)
  )
);
--> statement-breakpoint
CREATE UNIQUE INDEX saved_posts_offer ON saved_posts(user_id, listing_id);
--> statement-breakpoint
CREATE UNIQUE INDEX saved_posts_search ON saved_posts(user_id, request_id);
--> statement-breakpoint
CREATE INDEX idx_saved_posts_listing ON saved_posts(listing_id);
--> statement-breakpoint
CREATE INDEX idx_saved_posts_request ON saved_posts(request_id);
