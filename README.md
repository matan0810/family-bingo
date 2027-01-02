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

Node 22.

- `npm ci`: install the tools.
- `npm run dev`: the site on this machine, reloading as files change.
- `npm run check`: types, lint, format and unit tests. Must pass before any push.
- `npm run worker:test`: a whole game on the server, on Cloudflare's own engine on this machine;
  `npm run worker:build` checks that the server bundles.
- `npm run build`: what the site serves, into `dist/`; `npm run size` checks it stays light.
- `npm run e2e`: the browser test, after a build; `npm run e2e -- rating play` runs some of it. It is the
  site on the real server, in memory; `SHOTS=<folder>` with `screens-phone` or `screens-desktop` saves a picture of every screen.
- `node scripts/brand.ts`: draws the link card and the web manifest from `brand.json`.
- `npm run bump -- patch|minor|major`: prepare a release.

## The server's one-time setup

In a browser, once. Done; kept for the next time.
The template's `SERVER.md`, part 2, "Sign-in", says why each is as it is.

1. [Google Cloud → Clients](https://console.cloud.google.com/auth/clients), in the project
   `Mey Apps`: Create client → Web application, named `family-bingo`, with the redirect address
   `https://family-bingo-api.mey-apps.workers.dev/auth/google/callback`.
2. [Cloudflare](https://dash.cloudflare.com/) → Manage account → Account API tokens → Create token:
   "Edit Cloudflare Workers", with D1 → Edit and Account Analytics → Read added, named `family-bingo`. (The last is
   for the daily check alone; without it the check skips the day's requests, reads and writes.)
3. [The repository's Actions secrets](https://github.com/matan0810/family-bingo/settings/secrets/actions):
   `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`.
4. The release that carries the server deploys it. If the secrets came later: Actions → Deploy
   Worker → Run workflow, on `master`.

## Layout

| Path                                                    | What                                                                                    |
| ------------------------------------------------------- | --------------------------------------------------------------------------------------- |
| `src/screens/`, `src/sheets/`                           | The phases' screens; the settings, the other dialogs                                    |
| `src/components/`, `src/ui/`                            | Pieces they share; toast, confetti, install, questions                                  |
| `shared/`                                               | What the site and the server both use: the game's rules, limits, roles                  |
| `worker/`                                               | The server (`DESIGN.md`, section 6), its database and its tests                         |
| `src/game/`                                             | How times and places are written                                                        |
| `src/store/`                                            | The state, its selectors, what the players do                                           |
| `src/server/`                                           | What keeps the game: the account, the groups, the talk with the server                  |
| `src/about/`                                            | What the site is, its version and credits                                               |
| `src/privacy/`                                          | The shared privacy page, read into a window of the site                                 |
| `src/passport/`                                         | The passport and its stamps: how they are drawn and designed                            |
| `src/early/`                                            | The first screen, shown before the site's code is here                                  |
| `src/load/`                                             | What is downloaded after the first screen, and asked for again if it did not come       |
| `src/i18n/`, `src/styles/`, `src/theme/`, `src/router/` | Texts, styles, light and dark, addresses                                                |
| `public/`                                               | The service worker, the icons, the link card, the manifest                              |
| `scripts/`                                              | Version bump, CHANGELOG, releases, uptime, the daily check, size, brand                 |
| `tests/`                                                | The browser test, and the invented data all tests share                                 |
| `.github/`                                              | Checks, deploy and releases, weekly uptime check, daily check of the server, Dependabot |

Flags on Windows are drawn by the font of [country-flag-emoji-polyfill](https://github.com/talkjs/country-flag-emoji-polyfill)
(MIT), whose pictures are [Twemoji](https://github.com/twitter/twemoji)'s, CC BY 4.0. The typefaces are free ones. The
licences of all of these go with the site, in `public/licenses.txt`.
