# Family bingo

A road-trip bingo for the family, in Hebrew and English, for phones. Before the trip everyone guesses what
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
- `npm run dev`: the site on this machine, reloading as files change.
- `npm run check`: types, lint, format and unit tests. Must pass before any push.
- `npm run rules`: the Firestore rules, on the emulator.
- `npm run build`: what the site serves, into `dist/`; `npm run size` checks it stays light.
- `npm run e2e`: the browser test, after a build; `npm run e2e -- rating play` runs some of it, and
  `SHOTS=<folder>` with `screens-phone` or `screens-desktop` saves a picture of every screen.
- `node scripts/brand.ts`: draws the link card and the web manifest from `brand.json`.
- `npm run bump -- patch|minor|major`: prepare a release.

## Layout

| Path                                                    | What                                                             |
| ------------------------------------------------------- | ---------------------------------------------------------------- |
| `src/screens/`, `src/sheets/`                           | The phases' screens; the settings sheet and the other dialogs    |
| `src/components/`, `src/ui/`                            | Pieces they share; toast, confetti, install, questions           |
| `src/game/`                                             | The rules of the game and the parsing of its data: pure, tested  |
| `src/store/`                                            | The state, its selectors, and everything that speaks to Firebase |
| `src/i18n/`, `src/styles/`, `src/theme/`, `src/router/` | Texts, styles, light and dark, addresses                         |
| `public/`                                               | The service worker, the icons, the link card, the manifest       |
| `firestore.rules`                                       | The database's rules; `FAMILY_CODE` in it is a placeholder       |
| `scripts/`                                              | Version bump, CHANGELOG, releases, uptime, size, brand           |
| `tests/`                                                | Browser and rules tests, and the invented data all tests share   |
| `.github/`                                              | Checks, deploy and releases, weekly uptime check, Dependabot     |
