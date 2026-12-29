-- Problems people told of in their own words (shared/reports.ts). Nothing says whose one is: no
-- account and no game, and the day alone, so its time matches no time of an account's.
CREATE TABLE reports (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  day TEXT NOT NULL,
  words TEXT NOT NULL,
  screen TEXT NOT NULL,
  version TEXT NOT NULL
);
CREATE INDEX reports_day ON reports (day);
