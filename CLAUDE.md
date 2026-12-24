# Family bingo: working procedure

Family bingo (בינגו משפחתי in Hebrew; repository `family-bingo`) is a road-trip game: before the
trip everyone guesses what the others will say or do, and on the way each marks a personal
bingo card as things happen.
Live at https://matan0810.github.io/family-bingo/.

Sections 1 to 12 are the working method from `matan0810/project-template`, the same in every
project. **The code is on its way there** (issue #1): where a rule does not hold yet, section 13
says so, and section 13 wins until then.

This file is binding. Follow it on every task, in every session.

## 1. Ground rules

- The owner writes in Hebrew. Answer in Hebrew. Progress notes while working are short and
  in English, to save tokens; the report is in Hebrew.
- Everything in the repository is in English: docs, code comments, commit messages. The only
  Hebrew is interface text and user data.
- **Single source of truth.** Every fact lives in one place, and everywhere else links to it:
  planned work in the issues, the version in `package.json`, changes in `CHANGELOG.md`, rules
  and numbers in `DESIGN.md`, what is stored and which hosts are used in `SECURITY.md`. Never
  copy one into another. Shared values in code (a constant, a shape, a colour) are defined once
  and imported.
- Keep it simple. A new feature earns a control only if it cannot be a default.
- **No cost unless the owner agrees.** No paid service or API without the owner's yes.
- `master` is production. **Nothing reaches `master` until the owner says to release**
  ("תעלה גרסה", "תמזג", "release", or the like). A request to fix or build something is not
  a request to release it.
- Never rewrite published history: no force push, no rebase of `dev` or `master`.
- No model names or IDs in commits, docs or code. No secrets in the repository.

## 2. Working with the owner

- **Decisions are the owner's.** Look, wording, scope and what counts as a feature: when a
  request leaves one of these open, ask before building. Offer two to four options with a
  recommendation, not a survey.
- **Ideas first, then building.** When asked for ideas (features, names, statistics, a logo),
  present a numbered list, each with what it is and why, checked against the real data where
  that applies, and build only what the owner picks.
- **Show, don't describe, a visual choice.** For a look decision, render the options and send
  screenshots before touching the product: always both a desktop (1280×800) and a phone
  (390px), and say in plain words what each picture shows.
- **One question at a time.** A question about a wording and a question about a release are
  asked apart: a yes to one is not a yes to the other.
- **Words that speak for the owner are the owner's:** the privacy page's above all. A change to
  it is shown word for word and approved before it ships, and every fact in it is checked
  against the code first (what is stored, where, for how long, what deletes it).
- **Check, then claim.** A number or a claim about the product is checked against the code
  or the data before it is said. **Say when you were wrong.** If a number, a claim or an
  earlier recommendation turns out wrong, say so plainly in the report and correct it.
- **The owner often works from a phone.** Instructions for them are steps in a browser
  (a settings page, a workflow run), with the exact link, never terminal commands.
- **Report** after every task, in Hebrew: what changed, how it was tested, what was not
  tested, what the owner must do by hand, and whether it is on `dev` or live. Never call
  something live without having checked the deploy.

## 3. Branches

| Branch         | Role                                                                             | Who writes                      |
| -------------- | -------------------------------------------------------------------------------- | ------------------------------- |
| `dev`          | Integration. Every task lands here. CI runs every check on every push.           | Claude                          |
| `master`       | Production. Every push deploys and, with a new version, tags a release.          | Claude, only on a release order |
| `dependabot/*` | Dependency updates.                                                              | Dependabot                      |
| other          | A session's own working branch. Fast-forwarded into `dev`; otherwise disposable. | Claude                          |

`master` is always an ancestor of `dev`: work flows `dev` → `master` by fast-forward only.

Start every session with:

```
git fetch origin dev master
git checkout dev                 # or the session's working branch, reset to origin/dev
git pull --ff-only origin dev
git log --oneline -5 origin/master
git log --oneline origin/master..origin/dev   # what is waiting for the next release
```

If `master` has commits that `dev` lacks, stop and tell the owner.

## 4. Doing a task

1. **Understand.** Restate the request in one or two lines; ask if it is the owner's call
   (section 2).
2. **Plan.** For anything bigger than a small fix, outline the change and the files it
   touches. Update `DESIGN.md` when a rule, number or behaviour changes.
3. **Build** on `dev` (or a working branch based on it), in small commits that each leave
   the checks green.
4. **Test.** All of these, every time:
   - `npm run check` passes (types, lint, format, unit tests).
   - New logic gets a unit test next to it. Logic that reads real data is tested against
     the real data, not only against a sample.
   - A bug fix starts with a test that fails without the fix.
   - Any UI change is checked in a real browser: `npm run build && npm run e2e` (extend the
     smoke test for new screens and flows), and screenshots are looked at: desktop 1280×800
     and a 390px phone, every language, no page errors, no sideways scroll.
   - Speed is measured, not assumed: a change made for speed, or one that may cost it, is
     measured before and after on a slow connection. An "optimisation" that splits files can
     easily make the first screen slower.
   - Browser tests wait for a condition, never for a fixed time, and fail in seconds, not
     after a long default timeout.
5. **Record.** A line under `## [Unreleased]` in `CHANGELOG.md` for every change a user or
   the owner would notice (Added, Changed, Fixed, Removed, Security). Update `README.md` when
   setup, commands or layout change, `SECURITY.md` when what is stored or which hosts are
   used changes.
6. **Push to `dev`.** From a working branch: push it, then `git push origin HEAD:dev`
   (a fast-forward; if `dev` moved, merge `origin/dev` first).
7. **Check CI on `dev`**, fix it if it fails, then report (section 2).

### Deferred work and ideas

Postponed work and ideas are GitHub issues, not TODO comments or lists in docs: one issue
per topic, with what was found and the options. Close it when the work ships, with the
version.

**Before opening an issue, read the open ones.** A topic that touches an existing issue goes
there, as a section or a comment, never as a new one (the owner, 2026-12-18); a new issue is
only for a topic no open issue covers.

### Definition of done

Checks green, browser checked when the UI changed, CHANGELOG updated, pushed to `dev`, CI on
`dev` green, owner told.

### Commits

- Imperative subject under 72 characters: `Add room passwords`, `Fix menu on phones`.
- A blank line and a short body when the reason is not obvious.
- One topic per commit. Release commits are exactly `Release vX.Y.Z`.

## 5. Code

- TypeScript in strict mode. No `any`, no non-null assertions, no casts of outside data:
  everything from outside (files, storage, addresses, the network, the user) is parsed and
  checked, and a bad value falls back to a safe default.
- Code layout is whatever Prettier produces. Comments say why, not what.
- Logic lives in plain modules with no UI (pure, testable); components only display.
  One component per file, named like the file; split one that grows past about 150 lines.
- Styles use shared design tokens and logical properties (`inline-start`, not `left`), so
  right-to-left works without special cases.
- Every text a user reads is in the strings file, in every language; a test checks that
  each language has every key.
- **Light and dark, in every project** (the owner, 2026-12-18): the site follows the device
  until the visitor chooses in the settings, and the choice then wins. Every colour is a token
  with a value in both themes (`src/styles/global.css`).
- **Every name saved on the device starts with the repository's name** (`src/saved.ts`): all the
  owner's sites share one origin, and so one storage. A renamed key loses what people saved, so
  it never changes without code that moves the old value.
- Accessible by default: real `<button>`s and `<a>`s, a visible label or an `aria-label`,
  every screen has its own address. The browser test runs axe-core on every screen, in both
  themes; a new screen is added to its list (`tests/e2e/steps/screens.mjs`).
- A screen that fails says so and offers a way back (`ErrorBoundary`), never a blank page.
- No new runtime dependency without a reason in the commit body.
- **A first-visit guide is optional,** built only when the owner wants one. Where there is
  one: a few steps, only what a new user would not find alone, each pointing at the real
  control; skippable, shown once, reopened from the settings, with its own address. A big
  feature that is not obvious gets a step when it ships; small ones never do.
- **Brand and link card, in every project.** A name, a mark and a tagline go wherever the
  site's address travels: the tab's title, the favicon, the home-screen icons and the web
  manifest, and a link card of 1200 × 630 that chats (WhatsApp, Telegram) show, through Open
  Graph and Twitter tags with the card's address absolute. Each fact lives once: the name
  and tagline in `brand.json`, the colours in the design tokens, the address in
  `package.json`'s homepage, the mark in `public/favicon.svg`. `node scripts/brand.ts` draws
  the files, which are committed; a unit test fails when they are missing or stale, and the
  browser test checks the tags and that the card is served. The name and the mark are the
  owner's choice (section 2: options rendered and shown before building).

## 6. Security baseline

- Text from data or users is rendered as text, never as HTML.
- A Content Security Policy allows only the project's own files: no inline scripts, no
  outside hosts unless listed in `SECURITY.md` with a reason.
- Every value from a client is checked against a closed list; every length and number is
  capped. Every admin endpoint checks authorization first and has a test that it refuses.
- Files a user downloads are safe: CSV cells that start like a formula are escaped; file
  names cannot climb folders or hide their type.
- Secrets live in the hosting platform's secret store, never in the repository.
- **Real people's data and production's keys stay out of tests and out of the repository.** CI
  holds no key to a live server or database and does not depend on one: tests run on invented
  data of the same structure, and on a local copy of the server. A file the owner shares that
  names a person is never committed or published.
- **Sign-in is one method on every site** (the owner, 2026-12-20): Google through the site's
  own Worker, as `SERVER.md`, part 2, "Sign-in" sets out: the code flow with PKCE, a one-time
  code home (never a token in an address), every hash keyed by the Worker's pepper, no name or
  email kept, deletion on time and on request, a privacy page. A site with no accounts has no
  sign-in; none invents another.
- Supply chain: `ignore-scripts=true` in `.npmrc`, `npm ci` from the lockfile, `npm audit`
  blocks high advisories in runtime dependencies.
- CI: read-only permissions by default, more only for the job that needs it; checkouts do
  not keep the token (`persist-credentials: false`); no untrusted text in shell commands.
- `SECURITY.md` keeps the threat model: each threat, its answer and the test that proves it,
  plus the known limits that were accepted.

## 7. What CI runs

One reusable workflow, `.github/workflows/checks.yml`, called on every push to `dev` (and
working branches), every pull request, and again on `master` before a deploy, so `dev` and
production can never drift apart. A new check belongs there.

| Job                                    | What it proves                                                                                                                                           |
| -------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Types, lint, format, audit, unit tests | `npm audit --omit=dev --audit-level=high`, `npm run check`, `npm run worker:build`                                                                       |
| Browser smoke test                     | `npm run size`: the first download stays within its budget; `npm run e2e`: every screen on desktop and phone, every language, both themes, accessibility |

## 8. Versions

Semantic versioning, `MAJOR.MINOR.PATCH`:

| Bump    | When                                              |
| ------- | ------------------------------------------------- |
| `patch` | Fixes only, or new data                           |
| `minor` | Anything new or changed that users notice         |
| `major` | A break with the past (old addresses, saved data) |

**The bump is the owner's call.** Propose one by the table and say why; what the owner says
wins, and an order that names a bump ("תעלה פאץ׳") is followed without arguing.

The version lives in `package.json` and `package-lock.json`, kept in step by `npm run bump`
and checked by a test, and is shown in the interface.

## 9. Releasing (only on the owner's order)

A release is a push to `master` whose version has no tag yet. After the deploy, the deploy
workflow tags the commit `vX.Y.Z` and publishes a GitHub release with the version's
CHANGELOG section. Tags are created only by that workflow; never push one by hand.

**Before:** CI on `dev` is green; `## [Unreleased]` describes everything in
`git log origin/master..origin/dev`, plus any lines marked live without a version (if it
is empty there is nothing to release: say so); pick the bump by section 8 and tell the owner
which one and why.

**Release:**

```
npm run bump -- patch|minor|major     # version files + CHANGELOG section dated today
npm run check
git commit -am "Release vX.Y.Z"
git push origin HEAD:dev              # wait for CI on dev to pass
git push origin dev:master          # must fast-forward; if refused, stop and report
```

**After:** the deploy run passed every job; the releases page shows `vX.Y.Z` as latest; the
live interface shows `vX.Y.Z` (ask the owner if the session cannot reach it); tell the owner
the version, the release link, what is in it and what to check by hand.

**Without a version.** Docs, workflows and tooling reach `master` without a bump, on the
owner's order: fast-forward and skip `npm run bump`. If the owner wants a change users see to
go live without a version, mark its CHANGELOG line
`_(Live since YYYY-MM-DD, published without a version at the owner's request.)_`; it stays
under Unreleased until the next release, where `npm run bump` drops the mark. So the
CHANGELOG alone always tells what is live.

## 10. Something is wrong in production

- _How it is found:_ `.github/workflows/uptime.yml` checks the site and the server once a week, or when run by
  hand from the Actions tab, and opens an issue labelled `site-down`; the next check that finds
  all well closes it.
- _Rollback first:_ the owner re-runs the deploy of the previous release from the Actions
  tab (or the host's rollback), from a phone.
- _Hotfix:_ fix on `dev` with a test that reproduces the bug, a `Fixed` line in the
  CHANGELOG, then ask the owner for a `patch` release.
- _Undo a release:_ `git revert` on `dev`, then a `patch` release. Never reset or
  force-push.

## 11. Dependency updates

Dependabot opens at most two grouped pull requests a month against `dev` (npm, GitHub
Actions). Security updates target the default branch: never merge them from GitHub; merge
into `dev` locally like any update. For each: read its changelog, merge into `dev`, run
`npm run check` and `npm run e2e`, push, note it in the CHANGELOG if users notice. An update
that breaks the build gets an `ignore` in `dependabot.yml` with the reason, and the owner is
told. Tools pinned to the cloud sessions' versions (Playwright) are never upgraded alone.

## 12. The documents

| File           | Holds                                                       |
| -------------- | ----------------------------------------------------------- |
| `CLAUDE.md`    | How work is done (this file)                                |
| `README.md`    | What it is, how to run it, the layout; links to open issues |
| `DESIGN.md`    | Rules, numbers and behaviour: what the product does and why |
| `CHANGELOG.md` | Every change users notice, by version                       |
| `SECURITY.md`  | What is stored, which hosts, threats and answers, settings  |
| `SERVER.md`    | For a project with a server: the platform, identity, access |

## 13. This project

### Where it stands

The move to the owner's standard goes in stages, each released only on the owner's order:

1. The win condition, the new card and the one settings sheet: live (0.1.0).
2. The working method: `dev`, CI, versions, documents. The game itself does not change.
3. The code: React, strict TypeScript and Vite in the same look, still on Firebase; with it the
   fonts served by the site, a Content Security Policy, English, and a choice of light or dark.
4. The server: a Cloudflare Worker with D1, Google sign-in and groups, as in Douze (the owner,
   2026-12-24), live updates through a Durable Object, an audit log.
5. The switch: the data brought over, Firebase read-only for one release, then off.

Rules above that do not hold yet, and the stage that brings them:

- No React, TypeScript, strings file, second language, theme choice, size budget, Content
  Security Policy, link card, `brand.json` or axe checks (stage 3). The saved names are
  `bingo-me`, `bingo-welcome` and `bingo-tab`; stage 3 moves them to `family-bingo:` with code
  that carries the old values over.
- The app and its tests are not formatted by Prettier (`.prettierignore`); they are rewritten in
  stage 3, and until then keep their compact style (below).
- Hosts outside the site: Firebase and Google Fonts (`SECURITY.md`; stages 3 and 5).
- `LEGACY` in `js/config.js` holds real first names, the seed of the first game. It goes with
  Firebase (stage 5). Add no more names.

### Facts

- **Stack:** plain JavaScript as native ES modules in `js/`, no framework and no bundler;
  Firebase v10.12.2 (project `family-bingo-4c8e7`) from the gstatic CDN. Tooling in the root
  `package.json`; the scripts are TypeScript. Node 22 (`.nvmrc`); the rules' tests need Java.
- **Hosting:** GitHub Pages, deployed by `.github/workflows/deploy.yml` on every push to `master`.
  **Before the first push of that workflow to `master`,** the owner sets Settings → Pages →
  Source to **GitHub Actions**; until then Pages serves the branch and the deploy job fails.
- **The first tagged release:** with its bump, add
  `{"version": "0.1.0", "commit": "b41d76a044e329c30c89e91f79f51c9673758578"}` to
  `scripts/release-history.json`, so 0.1.0 is tagged where it went live.
- **Commands:** `npm run check` (types, lint, format, unit tests), `npm run rules` (Firestore
  rules on the emulator), `npm run e2e` (browser test; `npm run e2e -- rating play` runs some
  scenarios), `npm run build` (copies what the site serves into `dist/`),
  `npm run bump -- patch|minor|major`.
- **The version** is also a constant in `js/config.js`, written by `npm run bump` and checked by a
  test, because the app has no build step.
- **The service worker:** `sw.js` reads its own files network-first and revalidates; Firebase's code and
  the fonts cache-first. It never touches the Firestore or sign-in APIs. Bump `CACHE` when the shell
  list changes, and list every new `js/` module in `SHELL` (a unit test checks).
- **Offline (road trip):** Firestore uses `persistentLocalCache` (multi-tab), so the game opens without reception and offline writes survive the app being closed. `sw.js` never touches the Firestore or sign-in APIs, only `www.gstatic.com`, `fonts.googleapis.com` and `fonts.gstatic.com`. Server timestamps are set when a write reaches the server, so a pending `bingoAt` reads as `null`: `toggle()` asks for `serverTimestamp()` again instead of writing `null`. An offline bingo is timed when it syncs (accepted: the rules only trust `request.time`).
- **The home page** of the owner's sites (`matan0810.github.io`) shows `icons/icon-192.png` from
  this site: the file keeps its address.

### The app's code (`js/`)

Native ES modules, one job each. Imports only point "down" from `main.js`; the cycles between screens and actions
(views ↔ game, data → views) are fine because nothing runs at import time except in `main.js`.
Fixed page elements are wired by `init*()` functions that `main.js` calls once.

| Module        | What                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `config.js`   | Constants: Firebase config, `LEGACY`, `APP_NAME`, `MAX_PLAYERS`, `EMOJIS`/`COLOR`, `SIZES`, `WINS`, `PHASE`/`STAGES`, `TUNE`, `GOOD`, `STEPS`, `MINI`.                                                                                                                                                                                                                                                                                            |
| `logic.js`    | **Pure** game logic, no DOM/Firebase/state: `aboutOf`, `subjectOf`, `isActive`, `autoEmoji`, `lines`, `bingoCells`, `isBlackout`, `withPlaces`/`scoreRows`, `avgStars`/`weightOf`, `draw`, `shuffle`, `makeCards`, `cardStats`, `enough`, `endStats`, `formerPlayers`. Randomness is injectable. Unit-tested.                                                                                                                                     |
| `firebase.js` | The only importer of the gstatic CDN: `db`, `auth` and the Firebase functions.                                                                                                                                                                                                                                                                                                                                                                    |
| `state.js`    | `S`, the one state object (device, shared game data, screen), `setMe`, and selectors over it (`isAdmin`, `emo`, `poolFor`, `rateable`, `ranking`, `weight`, `tuned`, …).                                                                                                                                                                                                                                                                          |
| `html.js`     | The `html` tagged template: escapes every interpolated value; nested `html` goes in as is, lists are joined, `null`/`undefined`/`false` leave nothing (so `${cond && html`…`}` works). Pure, unit-tested.                                                                                                                                                                                                                                         |
| `ui.js`       | `$`/`$$`, `html`, HTML bits shared by views (`av`, `col`, `who`, `whoName`, `whoAv`, `countChips`, `medal`, `when`), `toast`, `confetti`.                                                                                                                                                                                                                                                                                                         |
| `data.js`     | Firestore: `startAuth`, `join`, `listen()` (9 counted `onSnapshot` sources; `ready(k)` renders once all delivered; an `events` error is not fatal; two suggestion queries that don't block), `need(ids)` for texts, `safe`, and the shared writes (`addItem`, `delItem`, `migrate`, `rate`, `saveConfig`, `writeGame`, `clearMarks`, …). A missing `config/settings` is seeded from `LEGACY`; an unreadable one falls back to `LEGACY` in memory. |
| `account.js`  | The device's name: `claim` (one batch: `players/{name}` + `members/{uid}.name`), `checkMyName`, `recordName`, `release`, `logout`.                                                                                                                                                                                                                                                                                                                |
| `game.js`     | Phase moves (each asks first), `generate`, `endGame`, `openCell` (the cell dialog), `toggle` (mark + journal entry in one batch), the "גם אצלך!" nudge, `tuneStats`, `summary()` (= `endStats` over `S`).                                                                                                                                                                                                                                         |
| `wording.js`  | Edit/suggest dialog, accept/reject suggestions, `cleanSuggestions`.                                                                                                                                                                                                                                                                                                                                                                               |
| `settings.js` | The founders' tab of the settings sheet (draft, `startCfg`, `saveCfg`, `leaveCfg`), `removePlayer`, backup/restore, wipes.                                                                                                                                                                                                                                                                                                                        |
| `dialogs.js`  | The settings sheet (⚙️: tabs by role, `fillSheet`), emoji picker, how to play, install; closing dialogs by ✕/backdrop (unsaved game settings ask first).                                                                                                                                                                                                                                                                                          |
| `views.js`    | `render()`, the welcome flow, view templates, `fill*()`, shared rows (`predRow`, `scoreRow`), and the one delegated click handler (`taps`: `data-*` attribute → action).                                                                                                                                                                                                                                                                          |
| `admin.js`    | The admin tab: stepper, the next step, board size, win condition, card tuning, 📊 counts, new card for a player, danger zone, stuck names; its own click handler (`initAdmin`).                                                                                                                                                                                                                                                                   |
| `summary.js`  | The end-of-game summary (prophets, awards, reveal, journal) and the history list.                                                                                                                                                                                                                                                                                                                                                                 |
| `main.js`     | Calls the `init*()` functions, registers `sw.js`, renders, starts auth.                                                                                                                                                                                                                                                                                                                                                                           |

- **State** lives in `S` (fields like `S.items`, `S.game`, `S.marks`, `S.claims` = `players/{name}`, `S.config`; `S.players` is the player list from the settings). Change it only through the listeners and the actions. **Never shadow browser globals** (a variable named `history` once broke `history.pushState`).
- **Render:**
  - `render()` works out the `stage` in this order: `load → code → welcome → load → pick → entry|rate|play|ended`.
  - It rebuilds the view HTML only when `S.view` (the key of me, stage, rater flag and looks) changes, keeping the textarea draft and the chosen chip.
  - Otherwise it calls `fill*()` functions that update lists in place.
  - Set `S.view = ""` to force a rebuild.
- **Events:** one delegated `#app.onclick` over the `taps` table in `views.js` (`data-look`, `data-me`, `data-del`, `data-edit`, `data-suggest`, `data-accept`, `data-reject`, `data-cell`, `data-rate`, `data-act`). The admin tab has its own handler on `#adm` (`data-act`, `data-size`, `data-win`, `data-tune`, `data-card`, `data-free`), and the founders' tab uses `data-cfg` inside `#cfgBox` (the `actions` map in `settings.js`).
- **Dialogs:** native `<dialog>` with an inner `.dlg` that starts with a sticky `.dlg-head` (title + ✕ `.x[data-close]`); a save button sits in a sticky `.row.save`. Tapping the backdrop or any `[data-close]` closes it. Emoji picker (`#lookDlg`), a card cell (`#cellDlg`), the settings sheet (`#setDlg`, tabs by role, see above), edit or suggest wording (`#editDlg`), how to play (`#howDlg`).
- **Welcome screen:** shown right after the family code, and again from the header logo. The back button or "יאללה" returns via `history.pushState`/`popstate`.
- **Writes:** wrap them in `safe(promise)`, which shows a toast on failure and resolves true or false. Use one batch for multi-document changes.
- **Logic goes in `logic.js`** when it can be pure (pass what it needs in), with a unit test. Screens and Firestore stay out of it.
- **Install:** `beforeinstallprompt` on Android, instructions on iOS. The install item appears only in settings.

### Style of the current code

- Match the existing style: compact modern JS (arrow functions, template literals, optional chaining), 2-space indent, double quotes, few comments that explain _why_. No dead code; remove what a change makes unused.
- UI text is Hebrew, playful, gender-neutral where possible, and plural-addressed ("לוחצים", "בוחרים"). Emojis are welcome, but don't overload.
- CSS:
  - Use the tokens on `:root` (`--bg --card --ink --muted --line --hot --sun --sky --shadow --me`), redefined for dark mode in both places (`@media (prefers-color-scheme: dark)` and `[data-theme="dark"]`).
  - Per-player color is `--c`.
  - RTL-safe: use logical properties (`inset-inline-*`, `margin-inline-*`).
  - Honor `prefers-reduced-motion`; the global rule already stops animations.
- Mobile first: check 360–390px width, no horizontal overflow, 44px+ tap targets.
- Keep the admin UI calm: one primary button per phase, rare or edge-case tools in collapsed `<details>`, each role sees only its own tabs. Every phase change needs `confirm()` with clear Hebrew text, and anything that deletes game data needs `typed()`.
- Don't add features the owner didn't ask for. When a request is ambiguous or cut off, state the assumption briefly and proceed.

### Tests

- `tests/unit/`: `node:test` over the pure modules; `scripts/*.test.ts`: Vitest over the release tooling.
- `tests/ui/`: `run.mjs` runs each file of `scenarios/` in a process and a browser of its own, a few
  at a time, on `harness.mjs`, which serves the repository and again under `/mock/` with the
  Firebase imports swapped for `mock.js`. It uses `/opt/pw-browsers/chromium` or
  `CHROMIUM_PATH` when there is one.
- `tests/rules/test.mjs`: allow and deny cases for `firestore.rules`; every rule touched gets both.
- `tests/types/`: the data shapes `tsc` checks `js/` against (`jsconfig.json`).
- **No hardcoded test data.** Names, roles, titles, codes, predictions, ratings and history live only in `tests/fixtures.mjs` (made-up names, not the family), which the browser mock and both suites import. Values the app owns (`LEGACY`, `EMOJIS`, `SIZES`, `APP_NAME` from `js/config.js`, the fallback code and the limits in the rules) are read from the source by `tests/source.mjs`. Every expectation (counts, who sees what) is computed from these, never typed in. Don't write test counts in the docs either.
- The harness opens the settings sheet with `sheet(p, tab)` (`open(…, { admin: true })` lands on the admin tab) and closes it with `closeSheet(p)`. Dialogs are accepted; prompts get `p.promptAnswer`, and `p.refuse = true` cancels the next confirm.
- `ui/mock.js` fixtures are chosen by URL hash params (`m=`, `size=`, `win=line`, `cfg=base|full|removed|none`, `claim=`, `member=0`, `deny=1`, `oldrules=1`, `oldtext=1`, `nohist=1`, `sugg=1`, `pending=1`, `nudge=1` (fire with `nudgeNow()`), `noauth=1`, `lag=1` (end it with `confirmPhase()`)). In play/ended, marks and journal entries come from `marksFor`/`eventsFor`. With `cfg=none` the app seeds settings from `LEGACY`. `OLD_ITEMS` use the old single-name format, and `NEW_ITEMS` the list format (general and group). Extend the fixtures and the mock when the app reads or writes something new.
