-- Friends (worker/src/friends/): the card a person is shown by, who is whose friend or asked to
-- be, and who blocked whom. Of accounts alone: nothing here refers to a game.
-- Append-only: once deployed, a change is a new file.
CREATE TABLE friend_cards (
  user TEXT PRIMARY KEY REFERENCES users (id) ON DELETE CASCADE,
  nickname TEXT NOT NULL,
  emoji TEXT NOT NULL
) WITHOUT ROWID;

-- One row for a pair, whoever asked: two requests at the same moment cannot make two.
CREATE TABLE friendships (
  id TEXT PRIMARY KEY,
  low TEXT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  high TEXT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  asker TEXT NOT NULL,
  asked_at INTEGER NOT NULL,
  -- Null while it is a request.
  accepted_at INTEGER,
  -- Said no to. Whoever asked is not told, and the row goes with every other old request.
  refused INTEGER NOT NULL DEFAULT 0,
  CHECK (low < high),
  CHECK (asker IN (low, high)),
  CHECK (accepted_at IS NULL OR refused = 0),
  UNIQUE (low, high)
) WITHOUT ROWID;
CREATE INDEX friendships_high ON friendships (high);
CREATE INDEX friendships_asked ON friendships (asked_at) WHERE accepted_at IS NULL;

CREATE TABLE blocks (
  id TEXT PRIMARY KEY,
  user TEXT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  blocked TEXT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  -- As it was seen then: they may have no card, and no game in common any more.
  nickname TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  UNIQUE (user, blocked)
) WITHOUT ROWID;
CREATE INDEX blocks_blocked ON blocks (blocked);
