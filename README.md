# Family bingo

A road-trip bingo for the family, in Hebrew and for phones. Before the trip everyone guesses what
the others will say or do ("five more minutes"); the admins rate the guesses with stars; each
player gets a personal card, with nothing on it about themselves, and marks it as things happen.

- Play: https://matan0810.github.io/family-bingo/
- The players' and admins' guide, in Hebrew: [`docs/guide.he.md`](docs/guide.he.md)
- How work is done: [`CLAUDE.md`](CLAUDE.md). What the game does and why: [`DESIGN.md`](DESIGN.md).
  What is stored and how it is guarded: [`SECURITY.md`](SECURITY.md). What changed:
  [`CHANGELOG.md`](CHANGELOG.md). What is planned:
  [the issues](https://github.com/matan0810/family-bingo/issues).

## Commands

Node 22; the rules' tests also need Java.

- `npm ci`: install the tools.
- `npm run check`: types, lint, format and unit tests. Must pass before any push.
- `npm run rules`: the Firestore rules, on the emulator.
- `npm run e2e`: the browser test; `npm run e2e -- rating play` runs some of it.
- `npm run build`: what the site serves, into `dist/`.
- `npm run bump -- patch|minor|major`: prepare a release.

## Layout

| Path                                      | What                                                         |
| ----------------------------------------- | ------------------------------------------------------------ |
| `index.html`, `style.css`, `js/`          | The app: plain ES modules, no build step                     |
| `sw.js`, `manifest.webmanifest`, `icons/` | Installing it and opening it with no reception               |
| `firestore.rules`                         | The database's rules; `FAMILY_CODE` in it is a placeholder   |
| `scripts/`                                | Build, version bump, CHANGELOG, releases, uptime             |
| `tests/`                                  | Unit, rules and browser tests                                |
| `.github/`                                | Checks, deploy and releases, weekly uptime check, Dependabot |
