-- What the daily check reads (.github/workflows/daily.yml), and nothing of anybody in either.
-- Append-only: once deployed, a change is a new file.

-- When a failure was first met: what the owner was told of already is not told again. Those from
-- before this have 0.
ALTER TABLE failures ADD COLUMN first_at INTEGER NOT NULL DEFAULT 0;

-- How many requests were refused in a day for passing a limit.
CREATE TABLE refusals (
  day TEXT PRIMARY KEY,
  count INTEGER NOT NULL
) WITHOUT ROWID;
