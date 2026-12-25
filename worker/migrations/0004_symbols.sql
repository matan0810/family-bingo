-- The emojis that stand for a trip, with a space between them; empty when none was chosen. A
-- finished game keeps its own. Append-only: once deployed, a change is a new file.

ALTER TABLE groups ADD COLUMN symbols TEXT NOT NULL DEFAULT '';
ALTER TABLE past_games ADD COLUMN symbols TEXT NOT NULL DEFAULT '';
