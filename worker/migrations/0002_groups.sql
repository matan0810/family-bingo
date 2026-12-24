-- A family's group, its people and its game (DESIGN.md, "The server"). A person is an account
-- (users); what they are in a group is a member, whose name they typed there. Everything of a
-- group's goes with it. Append-only: once deployed, a change is a new file.

CREATE TABLE groups (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  -- The keyed hash of the invite's secret.
  invite_hash TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  -- Goes up with every change, for the devices that follow the group (live.ts).
  version INTEGER NOT NULL DEFAULT 1,
  -- The phase. Every write names the phase it is for, and NOT NULL is what refuses it once the
  -- phase has moved on (change.ts).
  status TEXT NOT NULL DEFAULT 'entry' CHECK (status IN ('entry', 'rate', 'play', 'ended')),
  size INTEGER CHECK (size BETWEEN 2 AND 5),
  win TEXT NOT NULL DEFAULT 'full' CHECK (win IN ('full', 'line')),
  started_at INTEGER,
  -- The member the owner offered the group to, until they accept.
  offered_to TEXT REFERENCES members (id) ON DELETE SET NULL
);

CREATE TABLE members (
  id TEXT PRIMARY KEY,
  group_id TEXT NOT NULL REFERENCES groups (id) ON DELETE CASCADE,
  -- The account that holds the name; none while its person has yet to join.
  user TEXT REFERENCES users (id) ON DELETE SET NULL,
  name TEXT NOT NULL COLLATE NOCASE,
  role TEXT NOT NULL CHECK (role IN ('owner', 'admin', 'member')),
  emoji TEXT,
  -- 0 once out of the game: what they wrote is kept aside, and comes back with them.
  active INTEGER NOT NULL DEFAULT 1,
  joined_at INTEGER NOT NULL,
  UNIQUE (group_id, name)
);
CREATE UNIQUE INDEX members_user ON members (group_id, user) WHERE user IS NOT NULL;
CREATE UNIQUE INDEX members_owner ON members (group_id) WHERE role = 'owner';
CREATE INDEX members_by_user ON members (user);

CREATE TABLE predictions (
  id TEXT PRIMARY KEY,
  group_id TEXT NOT NULL REFERENCES groups (id) ON DELETE CASCADE,
  author TEXT NOT NULL REFERENCES members (id) ON DELETE CASCADE,
  text TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE INDEX predictions_group ON predictions (group_id);
CREATE INDEX predictions_author ON predictions (author);

-- Who a prediction is about: place 0 is its subject, the rest are involved. None: a general event.
CREATE TABLE about (
  prediction TEXT NOT NULL REFERENCES predictions (id) ON DELETE CASCADE,
  place INTEGER NOT NULL,
  member TEXT NOT NULL REFERENCES members (id) ON DELETE CASCADE,
  PRIMARY KEY (prediction, place),
  UNIQUE (prediction, member)
) WITHOUT ROWID;
CREATE INDEX about_member ON about (member);

CREATE TABLE ratings (
  prediction TEXT NOT NULL REFERENCES predictions (id) ON DELETE CASCADE,
  member TEXT NOT NULL REFERENCES members (id) ON DELETE CASCADE,
  stars INTEGER NOT NULL CHECK (stars BETWEEN 0 AND 3),
  PRIMARY KEY (prediction, member)
) WITHOUT ROWID;
CREATE INDEX ratings_member ON ratings (member);

-- Wordings a rater suggests to an author; they live only while rating. One each at a time.
CREATE TABLE suggestions (
  id TEXT PRIMARY KEY,
  prediction TEXT NOT NULL REFERENCES predictions (id) ON DELETE CASCADE,
  member TEXT NOT NULL REFERENCES members (id) ON DELETE CASCADE,
  text TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  UNIQUE (prediction, member)
);
CREATE INDEX suggestions_member ON suggestions (member);

CREATE TABLE cards (
  member TEXT NOT NULL REFERENCES members (id) ON DELETE CASCADE,
  place INTEGER NOT NULL,
  -- None once the prediction is deleted (its author's account, in the middle of a game).
  prediction TEXT REFERENCES predictions (id) ON DELETE SET NULL,
  -- When it was marked. Bingos and full cards are worked out from these (shared/game/marks.ts).
  marked_at INTEGER,
  PRIMARY KEY (member, place)
) WITHOUT ROWID;
CREATE INDEX cards_prediction ON cards (prediction);

-- Finished games. The results hold members' ids, never names: a deleted account leaves no name.
CREATE TABLE past_games (
  id TEXT PRIMARY KEY,
  group_id TEXT NOT NULL REFERENCES groups (id) ON DELETE CASCADE,
  ended_at INTEGER NOT NULL,
  title TEXT NOT NULL,
  size INTEGER NOT NULL,
  results TEXT NOT NULL,
  prophets TEXT NOT NULL
);
CREATE INDEX past_games_group ON past_games (group_id, ended_at);

-- Who did what, for the owner and the admins. Never a secret, nor a prediction's words.
CREATE TABLE audit (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  group_id TEXT NOT NULL REFERENCES groups (id) ON DELETE CASCADE,
  at INTEGER NOT NULL,
  actor TEXT REFERENCES members (id) ON DELETE SET NULL,
  action TEXT NOT NULL,
  subject TEXT REFERENCES members (id) ON DELETE SET NULL
);
CREATE INDEX audit_group ON audit (group_id, id);
CREATE INDEX audit_at ON audit (at);
CREATE INDEX audit_actor ON audit (actor);
CREATE INDEX audit_subject ON audit (subject);
