-- What the site's admin tells everyone and what the server's health is read from
-- (DESIGN.md, "The site's admin"). Append-only: once deployed, a change is a new file.

-- The one line at the top of the site; deleted once `until` has passed (cleanup.ts).
CREATE TABLE site_message (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  he TEXT NOT NULL,
  en TEXT,
  until INTEGER NOT NULL
);

-- The server's own failures: the address's shape and the kind of error, never who met it.
CREATE TABLE failures (
  place TEXT NOT NULL,
  kind TEXT NOT NULL,
  times INTEGER NOT NULL,
  last_at INTEGER NOT NULL,
  PRIMARY KEY (place, kind)
) WITHOUT ROWID;
