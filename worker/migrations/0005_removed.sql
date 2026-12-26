-- When a member was put aside (active = 0); none while they play. The clean-up (cleanup.ts)
-- deletes them for good a year later, and starts that year for whoever was put aside before this
-- column. Append-only: once deployed, a change is a new file.

ALTER TABLE members ADD COLUMN removed_at INTEGER;
CREATE INDEX members_removed ON members (removed_at) WHERE active = 0;
