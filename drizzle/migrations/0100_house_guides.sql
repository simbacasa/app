-- A host's short notes about their home. Only a guest they share it with can read them, until that stay ends.
CREATE TABLE house_guides (
  listing_id integer PRIMARY KEY REFERENCES listings(id) ON DELETE CASCADE,
  notes jsonb NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE house_guide_shares (
  arrangement_id uuid PRIMARY KEY,
  listing_id integer NOT NULL REFERENCES listings(id) ON DELETE CASCADE,
  guest_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  open boolean NOT NULL DEFAULT true,
  guest_note text,
  guest_note_at timestamptz,
  shared_at timestamptz NOT NULL DEFAULT now()
);
--> statement-breakpoint
CREATE INDEX idx_house_guide_shares_listing ON house_guide_shares(listing_id);
--> statement-breakpoint
CREATE INDEX idx_house_guide_shares_guest ON house_guide_shares(guest_id);
