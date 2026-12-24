# Security

What there is to protect, what the site stores and talks to, and how each threat is answered.
Update it whenever any of these change (CLAUDE.md, section 4). The game is kept on the owner's server;
what is said of Firestore and its rules is about the way back to Firebase (CLAUDE.md, section 13),
and goes with its code.

## What the site stores on a device

| Name                    | What                                                          |
| ----------------------- | ------------------------------------------------------------- |
| `family-bingo:me`       | The name this device plays as                                 |
| `family-bingo:welcomed` | Whether the welcome screen was seen                           |
| `family-bingo:tab`      | The last tab open in the settings                             |
| `family-bingo:theme`    | Light or dark, once chosen                                    |
| `family-bingo:language` | The language, once chosen                                     |
| Cache `family-bingo-v1` | A copy of the site (`public/sw.js`), so it opens offline      |
| Firestore cache         | A copy of the game (IndexedDB), so it opens with no reception |
| Firebase Auth           | The device's anonymous sign-in                                |

The site that ships saves these, and not the Firebase ones. Signing out removes them:

| Name                   | What                                                                    |
| ---------------------- | ----------------------------------------------------------------------- |
| `family-bingo:account` | The session's token, and the first name Google gave                     |
| `family-bingo:sign-in` | A random secret, while a sign-in is on its way                          |
| `family-bingo:group`   | The group on screen                                                     |
| `family-bingo:view`    | The group as this person last saw it, so it opens with no reception     |
| `family-bingo:invites` | The invites made on this device                                         |
| `family-bingo:joining` | An invite opened here and not answered yet (stays until it is answered) |

The first three were `bingo-me`, `bingo-welcome` and `bingo-tab` until 0.3.0; `src/saved.ts` moves
the old values over.

## What Firestore stores

| Path                      | Fields                                                                             | Notes                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| ------------------------- | ---------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `members/{uid}`           | `{code, name}`                                                                     | Created once per device with the family code. The rules compare it to `config/secret.code`, or to `FAMILY_CODE` in the rules when there's no secret yet.                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| `config/settings`         | `{title, players, founders, admins}`                                               | Game settings. Any member may create it once (the `LEGACY` seed); after that only founders update it, and `founders` must stay unchanged. Members read it.                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| `config/secret`           | `{code}`                                                                           | The family code. Only founders read or write it.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| `players/{name}`          | `{uid}`                                                                            | Which device owns a name. Any member may take a name over (the app asks "זה אתם?"; trust model). "Switch player" and logout delete it, and admins can release a stuck name.                                                                                                                                                                                                                                                                                                                                                                                                                             |
| `items/{id}`              | `{about, author, weight: 1, at}`                                                   | Prediction metadata only, readable by all members. `id` is a 20-char auto ID. `about` is a list of names: `[subject, ...involved]`, or `[]` for a general event. It never includes the author. The subject (`subjectOf(i)`, the first name) is who the prediction counts for (counts per player); everyone in the list is treated alike for secrecy, rating, suggestions and cards. Earlier multi-name items read the same way (first name = subject), so no migration. Items from the first version hold a single name string; `aboutOf(i)` on the client and `aboutOf()` in the rules normalize both. |
| `texts/{id}`              | `{text}` (≤140)                                                                    | Created in the same batch as the item. Readable by the author always, by raters in `rate` and by everyone in `play` except anyone it is about; in `ended`, by every member (the reveal). The author may update it in `entry` and `rate`. The client fetches texts one at a time with `getDoc` (no list queries).                                                                                                                                                                                                                                                                                        |
| `suggestions/{autoId}`    | `{item, from, fromUid, toUid, text, at}`                                           | Wording suggestions from raters, created only in `rate`. Only `toUid` (the author's device) and `fromUid` can read or delete them, and the client queries by those fields. Accepting means one batch: set the text and delete the suggestion. `cleanSuggestions` drops them outside `rate` or when the item is gone.                                                                                                                                                                                                                                                                                    |
| `game/state`              | `{status, cards: {player: [ids]}, size, win, at}`                                  | Only admins write it. `raters`/`raterUids` from older versions are still accepted but ignored.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| `marks/{player}`          | `{marked: [ids], bingo, blackout, bingoAt, blackoutAt}`                            | The owner writes only during `play`; admins write to reset. Timestamps are server time, and the rules reject forged ones.                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| `ratings/{item}_{player}` | `{item, player, stars 0..3}`                                                       | Only in `rate`, only admins, never on items about or by the rater. Ratings by former raters are kept and still count.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| `history/{autoId}`        | `{at, size, title, results: [{p, place, n, bingo, blackout}], prophets: [{p, n}]}` | Written by an admin when the game ends. Admins can delete it ("🗑️ מחיקת היסטוריה").                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| `events/{item}_{player}`  | `{item, player, at}`                                                               | When a cell was marked: written with the mark in one batch (`toggle`), deleted on unmark, only during `play`, `at` = server time. Admins clear them with the cards (`clearMarks`). Feeds the journal and the awards.                                                                                                                                                                                                                                                                                                                                                                                    |
| `looks/{player}`          | `{e}`                                                                              | The chosen emoji, which must be in `EMOJIS`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |

Old-format items that still have `text` in the item are migrated by their author's client (`migrate()`).

## What the server stores

The Worker `family-bingo-api` (`worker/`), on Cloudflare's free plan. The tables, and what each holds, are in `worker/migrations/`.

- **Of a person:** a keyed hash of Google's id, and when they were last here. No email, no Google name.
  In a group: the name they typed, their emoji, their role, and what they wrote, rated and marked.
- **Of a session:** the keyed hash of its token, for a year. An address is kept only as a keyed hash,
  for the hour or the day of the limit that counts it.
- **Of a group:** the keyed hash of its invite, its game, its past games, and a log of who did what
  (never a prediction's words), for a year.
- **Deleted on time** every ten minutes (`worker/src/cleanup.ts`); with an account, `DESIGN.md`,
  section 6. The key of the hashes, `ACCOUNT_PEPPER`, is made by the deploy and lives in Cloudflare.

| Threat                                       | Answer                                                                                                    | Checked by                                        |
| -------------------------------------------- | --------------------------------------------------------------------------------------------------------- | ------------------------------------------------- |
| Someone reading guesses about themselves     | One place decides what each answer holds; what is hidden is not sent                                      | `game.test.ts`: every person, every phase         |
| Doing what one's role may not                | One table, read before every action; a group one is not in is a 404                                       | `capabilities.test.ts`: every address, every role |
| Taking another's name, or guessing an invite | A held name cannot be claimed; 256 random bits, compared as a hash; wrong tries are counted               | `groups.test.ts`                                  |
| Two writes at once, or a late one            | One transaction, which checks the phase itself                                                            | `game.test.ts`, `tests/worker/run.mjs`            |
| Listening to a group's live line             | A signed ticket, for one member, one group and a minute; the site's origin only; the line carries no data | `live.test.ts`, `tests/worker/run.mjs`            |
| Stolen or forged sign-in                     | The code flow with PKCE, a one-time code tied to the browser that began                                   | `accounts.test.ts`                                |
| An invite leaking from the address           | It leaves the address and the history at once, and is never part of the way to Google                     | browser test (`sign-in`)                          |
| Flooding                                     | Limits on every write, by account or by address                                                           | `groups.test.ts`, `accounts.test.ts`              |

Accepted: a live ticket works more than once within its minute, and tells only that something changed.

## Hosts

| Host                                                                                       | Why                                   | Until         |
| ------------------------------------------------------------------------------------------ | ------------------------------------- | ------------- |
| `firestore.googleapis.com`, `identitytoolkit.googleapis.com`, `securetoken.googleapis.com` | The first game's data and its sign-in | Its code goes |

These three are only for a build with an empty `api` in `package.json`. The site that ships speaks to
`family-bingo-api.mey-apps.workers.dev` alone, over https and wss, for the game and the sign-in.

The stages are in `CLAUDE.md`, section 13. A Content Security Policy (`vite.config.ts`) allows the
site's own files and these three hosts, no inline script and no form; Trusted Types refuse any HTML
written from script, and any script address but the service worker's.

## Rules and trust

- Anonymous Auth plus a family code. The code lives in `config/secret` (set by founders in the app) and, as a fallback, in the published console rules. It is never in the repo. When you give the owner rules to paste, remind him to replace `FAMILY_CODE`. He knows the code; ask him if needed.
- **Trust model:** anyone who entered the code is a trusted family member. That's why any member can take over any name, including founders' names (accepted by the owner); whoever holds a founder's name has founder rights.
- **Involved people and general events:** a prediction is hidden from, never rated by, never suggested on and never put on the card of anyone in its `about` list. A general event (`[]`) can go on everyone's card.
- **Rules `get()` limits:** at most 10 document reads per request (20 for batches), and `exists()` and `get()` on the same document count separately. `owns()` therefore uses a single `get()` (a missing doc just fails), and `isFounder()`/`isAdmin()` read `settings()` without `exists()`. The texts-in-rating path is the tightest; the rules suite covers it. Admin checks also come first in `||` chains (`isAdmin() || owns(...)`) so bulk admin batches (new trip) don't do one `get()` per document. Keep it that way; the rules suite has a bulk-delete case (`BULK` in `tests/fixtures.mjs`).
- Any change to what the client writes or reads must be checked against `firestore.rules`. If the rules must change:
  1. Update `firestore.rules`.
  2. Test it on the emulator (see below).
  3. Give the owner the **full** rules text to paste into Firebase Console → Firestore → Rules → Publish.
  4. Tell him the order: code first, then rules, if the old rules would block the new code.
- XSS: React renders every value as text; there is no `dangerouslySetInnerHTML` and no `innerHTML`, and Trusted Types would refuse them. A browser check renders a prediction whose text is HTML.
- Everything read from Firestore, a backup file, the address or the device is parsed and checked (`src/game/parse.ts`), never cast.
- Accepted limitations: bingo and blackout are computed on the client (honor system), and admins are trusted.
- Anonymous Auth must stay enabled in the Firebase console: without it the app shows a connection error (the old no-auth fallback was removed).

## Threats and what answers them

| Threat                                   | Answer                                                                                                                                                | Checked by                                                              |
| ---------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------- |
| Script injection (XSS)                   | React renders text as text; the Content Security Policy and Trusted Types                                                                             | browser test (`predictions`, and every page fails on a blocked request) |
| A stranger reading or writing the game   | The family code, checked by the rules                                                                                                                 | rules tests                                                             |
| Someone reading guesses about themselves | The rules refuse the text until the game has ended                                                                                                    | rules tests                                                             |
| A player acting as an admin              | `isAdmin()` and `isFounder()` in the rules                                                                                                            | rules tests                                                             |
| A forged time of winning                 | Only the server's time is accepted                                                                                                                    | rules tests                                                             |
| A compromised dependency                 | Few ship (React, two fonts), from the lockfile, with no install scripts; `npm audit` in CI; the policy lets the page speak to the owner's server only | CI, browser test (`shipped`)                                            |
| A compromised workflow step              | Read-only permissions by default; checkouts keep no token                                                                                             | review                                                                  |
| A forged release                         | Releases only from the deploy workflow; version, commit and date checked                                                                              | unit (`changelog.test.ts`)                                              |

## Known limits, accepted

- While the first game is brought over (`scripts/import/`, once), a key that opens all of the Firebase
  project is an Actions secret. Only a workflow run by hand on this repository reads it; its public log
  has counts alone, it keeps no artifact, and the key is deleted afterwards (README.md).
- Anyone with the family code can take over any name, a founder's too, in the first game, kept in Firebase. Not on the server.
- The Firebase web key in `src/config.ts` is public by design. It opens nothing by itself: the rules
  and the code do the guarding.
- Every Pages project of an account shares one origin, and with it `localStorage` and the caches:
  names begin with the repository's, and the service worker deletes only its own copies.

- Firebase's package brings `@grpc/grpc-js`, for Node only: none of it reaches the site. The version
  it asks for has high advisories, so `package.json` overrides it with a patched one.

## Repository settings

Set by the owner on GitHub: Pages from GitHub Actions; Dependabot alerts and security updates;
secret scanning with push protection; CodeQL default setup; a ruleset that blocks deleting and
force-pushing `master` and `dev`; read-only workflow permissions.

## Reporting

Open an issue on the repository, or tell the owner directly.
