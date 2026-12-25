-- How the results are uncovered at the end: from the last place to the first, as a race, or as
-- cards to turn over. The admins choose. Append-only: once deployed, a change is a new file.

ALTER TABLE groups ADD COLUMN ceremony TEXT NOT NULL DEFAULT 'places'
  CHECK (ceremony IN ('places', 'race', 'cards'));
