-- What the site's admin stopped (STOPS, shared/admin.ts): a row while it is, until allowed again.
-- Append-only: once deployed, a change is a new file.
CREATE TABLE stops (what TEXT PRIMARY KEY CHECK (what IN ('sign-in', 'games'))) WITHOUT ROWID;
