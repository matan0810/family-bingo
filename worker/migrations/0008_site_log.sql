-- What the site's admin did and when, for a year (LIMITS.auditDays). Never of whom: someone deleted
-- at their request is not kept here either. Append-only: once deployed, a change is a new file.
CREATE TABLE site_log (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  at INTEGER NOT NULL,
  action TEXT NOT NULL
);
CREATE INDEX site_log_at ON site_log (at);
