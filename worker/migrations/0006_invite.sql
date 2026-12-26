-- The invite's secret, sealed (worker/src/seal.ts), so that every admin can send the link at any
-- time; none for a link made before this. `groups.offered_to` is no longer used: a group is not
-- handed over. Append-only: once deployed, a change is a new file.

ALTER TABLE groups ADD COLUMN invite_sealed TEXT;
