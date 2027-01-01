# Security

What there is to protect, what the site stores and talks to, and how each threat is answered.
Update it whenever any of these change (CLAUDE.md, section 4).

## What the site stores on a device

| Name                    | What                                                     |
| ----------------------- | -------------------------------------------------------- |
| `family-bingo:theme`    | Light or dark, once chosen                               |
| `family-bingo:language` | The language, once chosen                                |
| Cache `family-bingo-v1` | A copy of the site (`public/sw.js`), so it opens offline |

Signing out removes these:

| Name                     | What                                                                    |
| ------------------------ | ----------------------------------------------------------------------- |
| `family-bingo:account`   | The session's token, and the first name Google gave                     |
| `family-bingo:sign-in`   | A random secret, while a sign-in is on its way                          |
| `family-bingo:group`     | The group on screen                                                     |
| `family-bingo:view`      | The group as this person last saw it, so it opens with no reception     |
| `family-bingo:groups`    | My games as the home screen showed them last, for no reception          |
| `family-bingo:uncovered` | Of each group, when the game whose results were uncovered here began    |
| `family-bingo:emoji`     | The default emoji, once chosen                                          |
| `family-bingo:passport`  | How my passport looks, as the server told it last                       |
| `family-bingo:joining`   | An invite opened here and not answered yet (stays until it is answered) |

A prediction typed and not saved yet is kept in that tab alone (`sessionStorage`, `family-bingo:draft:<member>`),
and goes once saved, on signing out, or with the tab.

What versions before the server left, the copy of the first game among it, is deleted
(`src/saved.ts`).

## What the server stores

The Worker `family-bingo-api` (`worker/`), on Cloudflare's free plan. The tables, and what each holds, are in `worker/migrations/`.

- **Of a person:** a keyed hash of Google's id, when they were last here, and the look of their passport once
  chosen (four choices out of closed lists). No email, no Google name.
  In a group: the name they typed, their emoji, their role, and what they wrote, rated and marked.
- **Of a session:** the keyed hash of its token, for a year. An internet address is not kept at all:
  Cloudflare's rate limiters are handed its keyed hash, and count it in memory for a minute.
- **Of a group:** its invite, as a keyed hash and sealed, its game, the look of its stamp, its past games, and a log of who did what
  (never a prediction's words), for a year.
- **Of an invitation to someone by name:** which waiting name is for which account, and when it was sent. Until they answer or
  the name goes, for 30 days at most (`LIMITS.invitationDays`), and until the account is deleted. No list of who played with whom is kept: it is
  read from the games they share when asked for.
- **Of friends** (`worker/src/friends/`): a person's card, once they chose one (a nickname and an emoji); who is whose friend, and who asked
  whom and when, with whether it was refused; and who blocked whom and when, with the nickname they were seen by then. A request goes after 30 days
  (`FRIEND_LIMITS.requestDays`), refused or not. The rest stays until it is undone, or until either account is deleted.
- **Of someone put aside in a group:** the same as before, and when it was, for a year (`DESIGN.md`, section 6).
- **Of the site:** the admin's message to everyone, until its time is over; what the admin stopped, until it is allowed
  again; and the server's own failures: the
  address's shape, the kind of error and how often, never who met it, for 90 days; and a log of the
  admin's acts, each with its time and nothing of whom, for a year. The admin's sums are counted
  from the tables when asked for.
  How many errors, uses and new games came from everyone together is counted until the day ends, and how many
  requests passed a limit on each day, for 30 days.
- **Of an error on a visitor's device,** sent by itself, signed in or not: the error's kind and message without anything quoted,
  addresses, long numbers or Hebrew (`cleanMessage`), the site's file and the line in it, the screen's name alone, the version, and the
  browser with its major version and system. No account, no address, no game. One row for each error of a version, with how
  many devices met it; a device tells of each once and of 20 at most. Deleted once handled, and in any case within 90 days.
- **Of use:** for each day, how many devices opened the site and how many of them were signed in, for 400 days. A device
  tells each once a day, before signing in too, with no session and nothing that says which device it is
  (`src/server/reportUses.ts`). It is the one thing sent before a sign-in, but for an error.
- **Of a problem someone told of:** up to 300 characters of their own words, the screen out of a closed list
  (home, or a game's phase; never which game), the version and the day. Nothing leads to who wrote it, so deleting an
  account leaves it. Deleted once handled, and in any case within 90 days. How many an account sent today is counted apart, by a
  keyed hash of its own, until the day ends or the account is deleted.
- **Deleted on time** every ten minutes (`worker/src/cleanup.ts`); with an account, `DESIGN.md`,
  section 6. The key of the hashes, `ACCOUNT_PEPPER`, is made by the deploy and lives in Cloudflare.

| Threat                                       | Answer                                                                                                                                                                                                                | Checked by                                                                |
| -------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------- |
| Someone reading guesses about themselves     | One place decides what each answer holds; what is hidden is not sent                                                                                                                                                  | `game.test.ts`: every person, every phase                                 |
| Doing what one's role may not                | One table, read before every action; a group one is not in is a 404                                                                                                                                                   | `capabilities.test.ts`: every address, every role                         |
| Taking another's name, or guessing an invite | A held name cannot be claimed; 256 random bits, compared as a hash; wrong tries are counted                                                                                                                           | `groups.test.ts`                                                          |
| Two writes at once, or a late one            | One transaction, which checks the phase itself                                                                                                                                                                        | `game.test.ts`, `tests/worker/run.mjs`                                    |
| Listening to a group's live line             | A signed ticket, for one member, one group and a minute; the site's origin only; the line carries no data                                                                                                             | `live.test.ts`, `tests/worker/run.mjs`                                    |
| Stolen or forged sign-in                     | The code flow with PKCE, a one-time code tied to the browser that began                                                                                                                                               | `accounts.test.ts`                                                        |
| An attack by sign-ins or new games           | The site's admin stops either for everyone else; whoever is in goes on                                                                                                                                                | `accounts.test.ts`, `admin.test.ts`, browser test (`site-admin`)          |
| An invite read out of the database           | Sealed with AES-GCM under a key made of `ACCOUNT_PEPPER` and the group; told to the group's admins only                                                                                                               | `groups.test.ts`                                                          |
| Inviting strangers, or learning of accounts  | Only friends, and whoever is in a game with me now, never named by their account; an invitation is told to its person alone, and nobody is in a game before their yes                                                 | `invitations.test.ts`                                                     |
| Reaching someone through friends             | A request only to whoever I share a game with; no account is ever named; a refusal and a removal are not told; a block hides each from the other, checked again as a request is written                               | `friends/friends.test.ts`, browser test (`friends`)                       |
| An invite leaking from the address           | It leaves the address and the history at once, and is never part of the way to Google                                                                                                                                 | browser test (`sign-in`)                                                  |
| The admin's deletion misused                 | Checked first on every request; both names in full, no list and no words of anyone's; the name typed again                                                                                                            | `people.test.ts`, `app.test.ts`, browser test (`site-admin`)              |
| The admin's page telling who plays           | Sums alone; the server answers its address to the accounts of `ADMIN_USERS` only                                                                                                                                      | `admin.test.ts`, `app.test.ts`                                            |
| Flooding                                     | Cloudflare's rate limiters on every write, by account or by address; what anyone can send, and new games, have a daily cap for everyone together. A limiter that fails lets requests through, and the caps still hold | `rate.test.ts`, `groups.test.ts`, `limits.test.ts`, `npm run worker:test` |
| A report traced to who wrote it              | No account and no game beside it, the day alone, its count under a hash of its own until the day ends                                                                                                                 | `reports.test.ts`, browser test (`site-admin`)                            |
| An error telling of who met it               | Sent without the session, its message cleaned on both ends, and only errors of the site's own files                                                                                                                   | `errors.test.ts`, `errorReport.test.ts`, browser test (`site-admin`)      |
| Addresses gathered by the limits             | The database holds none, in no form                                                                                                                                                                                   | `rate.test.ts`                                                            |
| Details in a public issue or log             | An alert is made of fixed words and numbers alone: no address, no id, no text of an error                                                                                                                             | `daily.test.ts`, `uptime.test.ts`                                         |

Accepted: a live ticket works more than once within its minute, and tells only that something changed.

## Hosts

The page speaks to `family-bingo-api.mey-apps.workers.dev` alone (`api` in `package.json`), over
https and wss, for the game and the sign-in. A Content Security Policy (`vite.config.ts`) allows
that and the site's own files, no inline script and no form; Trusted Types refuse any HTML written
from script, and any script address but the service worker's.

React renders every value as text; there is no `dangerouslySetInnerHTML` and no `innerHTML`.
Everything read from the server, the address or the device is parsed and checked
(`src/server/read.ts`), never cast.

The privacy page the owner's sites share is on the site's own origin, and is read from there when it is opened. It is parsed
into a document of its own, where nothing runs, and drawn again from its words and a closed list of elements
(`src/privacy/Written.tsx`), never as HTML.

## Threats and what answers them

| Threat                      | Answer                                                                                                                                                                              | Checked by                                                              |
| --------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------- |
| Script injection (XSS)      | React renders text as text; the Content Security Policy and Trusted Types                                                                                                           | browser test (`predictions`, and every page fails on a blocked request) |
| A compromised dependency    | Few ship (React, and typefaces served by the site itself), from the lockfile, with no install scripts; `npm audit` in CI; the policy lets the page speak to the owner's server only | CI, browser test (`shipped`)                                            |
| A compromised workflow step | Read-only permissions by default; checkouts keep no token                                                                                                                           | review                                                                  |
| A forged release            | Releases only from the deploy workflow; version, commit and date checked                                                                                                            | unit (`changelog.test.ts`)                                              |

## Known limits, accepted

- Every Pages project of an account shares one origin, and with it `localStorage` and the caches:
  names begin with the repository's, and the service worker deletes only its own copies.

## Repository settings

Set by the owner on GitHub: Pages from GitHub Actions; Dependabot alerts and security updates;
secret scanning with push protection; CodeQL default setup; a ruleset that blocks deleting and
force-pushing `master` and `dev`; read-only workflow permissions. The Actions variable `ADMIN_USERS`:
the account codes of the site's admins (`.github/workflows/deploy-worker.yml`).

## Reporting

Open an issue on the repository, or tell the owner directly.
