-- The tables every server starts with: accounts and their sessions, the counters behind the
-- rate limits, and what the admin's page shows. Nothing names a person: an account is a keyed
-- hash of Google's id, and every token is kept as its keyed hash (the template's SERVER.md, "Sign-in").
-- Append-only: once deployed, a change is a new file.

CREATE TABLE users (
  id TEXT PRIMARY KEY,
  created_at INTEGER NOT NULL,
  -- When the account was last used: one left idle for 24 months is deleted (cleanup.ts).
  last_seen_at INTEGER NOT NULL
);
CREATE INDEX users_last_seen ON users (last_seen_at);

CREATE TABLE sessions (
  token_hash TEXT PRIMARY KEY,
  user TEXT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  created_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL
);
CREATE INDEX sessions_user ON sessions (user);
CREATE INDEX sessions_expires ON sessions (expires_at);

-- A sign-in under way, between the address that sends the person to Google and the one Google
-- sends them back to: at most ten minutes. `device` is the SHA-256 of a random secret that the
-- browser keeps and shows at the end, so only that browser can finish it.
CREATE TABLE sign_ins (
  state_hash TEXT PRIMARY KEY,
  verifier TEXT NOT NULL,
  back TEXT NOT NULL,
  device TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE INDEX sign_ins_created ON sign_ins (created_at);

-- The one-time code a finished sign-in hands the site in its address, traded for the session:
-- for two minutes, once.
CREATE TABLE sign_in_codes (
  code_hash TEXT PRIMARY KEY,
  user TEXT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  back TEXT NOT NULL,
  device TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE INDEX sign_in_codes_user ON sign_in_codes (user);

CREATE TABLE counters (
  -- What is counted and the keyed hash of whose: never an address in clear.
  key TEXT PRIMARY KEY,
  until INTEGER NOT NULL,
  count INTEGER NOT NULL
);
CREATE INDEX counters_until ON counters (until);

-- Errors the site met on visitors' devices: one row per error, counted by device.
CREATE TABLE errors (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  version TEXT NOT NULL,
  message TEXT NOT NULL,
  file TEXT NOT NULL,
  -- Where it was first met: the line and column, and the screen.
  at TEXT NOT NULL,
  screen TEXT NOT NULL,
  -- The different browsers it was met in, parted by commas.
  browsers TEXT NOT NULL,
  -- 1 when the whole screen fell on any device.
  crash INTEGER NOT NULL,
  devices INTEGER NOT NULL,
  first_at INTEGER NOT NULL,
  last_at INTEGER NOT NULL,
  UNIQUE (version, message, file)
);

-- How much the site is used: for each day and thing, how many devices. Sums only.
CREATE TABLE uses (
  day TEXT NOT NULL,
  event TEXT NOT NULL,
  devices INTEGER NOT NULL,
  PRIMARY KEY (day, event)
) WITHOUT ROWID;
