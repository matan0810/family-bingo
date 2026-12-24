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
- `npm run worker:test`: a whole game on the server, on Cloudflare's own engine on this machine;
  `npm run worker:build` checks that the server bundles.
- `npm run build`: what the site serves, into `dist/`; `npm run size` checks it stays light.
- `npm run e2e`: the browser test, after a build; `npm run e2e -- rating play` runs some of it (`group-…` and `sign-in` are the site on the real server, in memory), and
  `SHOTS=<folder>` with one of the `…screens-…` saves a picture of every screen.
- `node scripts/brand.ts`: draws the link card and the web manifest from `brand.json`.
- `npm run bump -- patch|minor|major`: prepare a release.

## The server's one-time setup

In a browser, once. Done; kept for the next time.
The template's `SERVER.md`, part 2, "Sign-in", says why each is as it is.

1. [Google Cloud → Clients](https://console.cloud.google.com/auth/clients), in the project
   `Mey Apps`: Create client → Web application, named `family-bingo`, with the redirect address
   `https://family-bingo-api.mey-apps.workers.dev/auth/google/callback`.
2. [Cloudflare](https://dash.cloudflare.com/) → Manage account → Account API tokens → Create token:
   "Edit Cloudflare Workers", with D1 → Edit added, named `family-bingo`.
3. [The repository's Actions secrets](https://github.com/matan0810/family-bingo/settings/secrets/actions):
   `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`.
4. The release that carries the server deploys it. If the secrets came later: Actions → Deploy
   Worker → Run workflow, on `master`.

### The first game, from Firebase

Once, and only by the owner. Firebase is read, never changed.

1. On the site, open a new group under the very name you had in the old game. Add nothing to it.
2. [Firebase → Service accounts](https://console.firebase.google.com/project/family-bingo-4c8e7/settings/serviceaccounts/adminsdk):
   Generate new private key. The file opens the whole project: it goes nowhere but the next step.
3. [The repository's Actions secrets](https://github.com/matan0810/family-bingo/settings/secrets/actions):
   a new one, `FIREBASE_SERVICE_ACCOUNT`, with the file's whole text.
4. [Import from Firebase](https://github.com/matan0810/family-bingo/actions/workflows/import-firebase.yml)
   → Run workflow. The other players then wait in the group, each for its person to choose the name.
5. Delete the secret, the file, and the key itself, in
   [Google Cloud](https://console.cloud.google.com/iam-admin/serviceaccounts?project=family-bingo-4c8e7)
   (the account → Keys).

## Layout

| Path                                                    | What                                                                   |
| ------------------------------------------------------- | ---------------------------------------------------------------------- |
| `src/screens/`, `src/sheets/`                           | The phases' screens; the settings sheet and the other dialogs          |
| `src/components/`, `src/ui/`                            | Pieces they share; toast, confetti, install, questions                 |
| `shared/`                                               | What the site and the server both use: the game's rules, limits, roles |
| `worker/`                                               | The server (`DESIGN.md`, section 6), its database and its tests        |
| `src/game/`                                             | The parsing of the game's data: pure, tested                           |
| `src/store/`                                            | The state, its selectors, what the players do; `backend.ts`, the seam  |
| `src/firebase/`, `src/server/`                          | The way back, and what keeps the game now; a build has one of them     |
| `src/i18n/`, `src/styles/`, `src/theme/`, `src/router/` | Texts, styles, light and dark, addresses                               |
| `public/`                                               | The service worker, the icons, the link card, the manifest             |
| `firestore.rules`                                       | The database's rules; `FAMILY_CODE` in it is a placeholder             |
| `scripts/`                                              | Version bump, CHANGELOG, releases, uptime, size, brand                 |
| `tests/`                                                | Browser and rules tests, and the invented data all tests share         |
| `.github/`                                              | Checks, deploy and releases, weekly uptime check, Dependabot           |
