CREATE TABLE invitation_connection_visibility (
  user_id text PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE
);
