-- A name that waits in a group for the account it was opened for (worker/src/invitations.ts),
-- until they answer, or for LIMITS.invitationDays. A name nobody was invited to has no row.
-- Append-only: once deployed, a change is a new file.
CREATE TABLE invitations (
  member TEXT PRIMARY KEY REFERENCES members (id) ON DELETE CASCADE,
  user TEXT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  created_at INTEGER NOT NULL
) WITHOUT ROWID;
CREATE INDEX invitations_user ON invitations (user);
CREATE INDEX invitations_created ON invitations (created_at);
