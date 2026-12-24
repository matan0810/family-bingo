# Family bingo: design

What the game does and why: the rules, the numbers and the behaviour. A change to any of them is
made here first (CLAUDE.md, section 4). How data is kept and guarded is in `SECURITY.md`; the
players' guide, in Hebrew, is `docs/guide.he.md`.

## 1. Scope

| In                                                     | Out                                      |
| ------------------------------------------------------ | ---------------------------------------- |
| One family's game at a time, on everyone's own phone   | Several families in one place (issue #1) |
| Guesses, ratings, personal cards, a summary, a history | Playing against strangers                |

## 2. Look

Playful and warm, on a phone first: big rounded cards, the Secular One display face, each
player in the colour of their emoji. The tokens are in `src/styles/global.css`, light and dark; the site follows
the device until the visitor chooses in the settings. A player's colour as text is mixed with the
ink until it reads (`--c-text`). The interface is in Hebrew, right to left, gender-neutral where
possible and addressed to everyone ("לוחצים", "בוחרים"), and in English; it starts in the
browser's language (`src/i18n/strings.ts`), and the settings change it. What players write stays as
they wrote it. From 900px wide (`src/styles/desktop.css`) each phase's two groups stand side by side: what is being
done now, large, and what goes with it. Tap targets are at least 44px. One primary button per phase; rare
tools are folded away; each role sees only its own tabs.

## 3. The game (phases in `game/state.status`)

1. **entry**: each player adds predictions `{about, text}`: about one subject (optionally with involved people) or a general event, never about themselves. **Secrecy:** a player sees only the predictions they wrote. The rules enforce this, not just the UI. Authors can edit (✏️) and delete (🗑️) their own predictions.
2. **rate** (fixed phase): **the admins (founders included) are the raters**; there is no rater picker. Each rater gives 0–3 stars (🥱 = 0) to predictions that are neither about them nor written by them. No adding or deleting, but authors can still edit their text, and raters can send the author a wording suggestion (✏️) that the author accepts or declines. Pending suggestions are dropped when the phase ends. From `play` on, texts are locked.
3. **play**: the admin picks the board size (2×2, 3×3, 4×4 or 5×5) and the win condition (`WINS`, `S.winSel` → `game/state.win`: `full` = a full card, the default, stored as no field (`winField`) so it also works under rules from before the choice; `line` = the first bingo, which needs the rules that accept `win`) and generates the cards. Each card is built by `makeCards` (see "Cards" below). Tapping a cell opens it (`#cellDlg`, `openCell`) with the full text; marking or unmarking takes the "✅ זה קרה!" button there, so a stray tap never marks (also after the game, read-only). A row, column or diagonal is a bingo, and a full card is a blackout; which one wins follows `win()` (the rule line `#rule`, the banner, the scoreboard badges and the bingo toast follow it too). **New card for one player** (`newCard(p)`, founders only, play only): from the folded "🎲 כרטיס חדש לשחקן" in the admin tab (`data-card`). It acts at once, after a confirm: one batch writes `game/state` with that player's new card (same size, the best of a few draws against the old one), resets `marks/{p}` and deletes their `events`. That player's device toasts "🎲 קיבלת כרטיס חדש!". **"גם אצלך!"** (`nudge`): when another player marks a cell that is also on my card and not marked here, a bar offers to mark it with one tap (once per cell; client-only, from the `marks` snapshots). Toasts and confetti show for everyone, and a live scoreboard shows places 🥇🥈🥉.
4. **ended**: only the admin ends the game (a win does not end it; `win` is kept in the ended state). Results (and the prophets table) are written to `history`, and everyone sees the winner, the final table, their own card read-only, and the summary (`endStats`): "🔮 נביאי המשפחה" (a point to the author of every prediction someone marked), awards (fastest, marked by most players, most predictable subject, best-rated that never happened), "🎭 מי ניחש מה" (the reveal: every prediction on a card with its author) and "📜 יומן הטיול" (the marks by time, from `events`). **The reveal:** in `ended` every member may read every text, including ones about themselves. "New game" goes back to entry, and predictions and ratings are kept.

The admin can move backwards with a confirmation each time: rate → entry, entry → rate, and play → rate (which wipes the cards and marks). Ratings always survive.

**Places** (`scoreRows(players, marks, win)`): with `full` (`byPlace`), a blackout comes first (earliest `blackoutAt` wins), then more marks, then having a bingo (earliest `bingoAt`). With `line` (`byLine`), a bingo comes first (earliest `bingoAt`), then more marks. Ties share a place.

**Card weights:** `weightOf(i) = (item.weight ?? 1) × (avgStars + 0.5)^power` (power from the tuning, 2 by default), where an unrated prediction counts as 1.5 stars. `item.weight` is the manual-priority hook; keep it.

**Cards (`makeCards(N)`):** all weighted draws without replacement (`draw`), from `poolFor(p)` (active predictions not about or involving `p`):

1. **Shared moments:** one small "hot" set is drawn from all active ones; each card first takes `k` of them (those allowed for its owner), so some events hit several cards at once. The smaller the set relative to `k`, the more crossings.
2. **Variety:** the rest is drawn with a cap per subject (`subjectOf(i)`, general events as one bucket) of `ceil(N / subjects in the pool) + extra`. When nothing under the cap is left, the cap is ignored rather than leaving cells empty.
3. **Shuffle:** positions are shuffled, since drawing by weight puts the strongest predictions first (they would crowd the top rows).
4. **Enough predictions (📊 `#enough`, the admin tab in entry and rate):** per board size, from the smallest `poolFor` across players: ✅ at 2.5× the cells, 👌 at 1×, ❌ below.
5. **Tuning (`TUNE`):** the admin picks, in a collapsed "🎛️ כוונון הכרטיסים" before generating, three levels (middle = default): crossings (`k = round(N·f)`, hot set `k·h`), how much stars count (the power 1/2/3), and subject variety (cap extra ∞/1/0). It lives in memory only (not in `game/state`, so no rules change). While open, `cardStats` averages a few dry runs of `makeCards` into a preview: cells two cards share, and the most cells one person gets on a card.

## 4. Addresses

`#/` is the game. The others open over it, and the phone's back button closes them back to it:
`#/welcome` (the logo), `#/how` (how to play) and `#/settings`, with a tab each: `/me`, `/admin`,
`/game`. A cell, an emoji or a wording is chosen in a dialog with no address.

On the server (section 6) there are also `#/groups` (my groups) and `#/groups/new`,
`#/join/<group>/<secret>` (an invite: kept on the device and at once replaced by `#/join`, so the
secret stays out of the history and of the way to Google) and `#/signed-in`, where Google's sign-in
comes back. `#/` is then the game of the group last opened here; with none it is my groups, and with
one group only, that group.

## 5. People and settings

- **No names or codes are hard-coded** in the code, the rules or UI text. Title, players, founders and admins all live in `config/settings` (`{title, players, founders, admins}`). A game without a title shows the site's name.
- **Migration (`LEGACY`, in `src/config.ts`):** the only names in the code are the one-time seed from the first version. If `config/settings` doesn't exist, the first client to load creates it from `LEGACY` (the rules allow any member to create it once), so the running game carries on with nothing lost. Never delete data in a migration. Normalize old shapes on read instead (`src/game/parse.ts`).
- **Players** are managed in the app by founders (max 12, only in entry).
  - Removing a player is treated as dangerous: it is its own action in the danger zone (`removePlayer`, not part of the draft), entry only, never a founder, blocked while the draft is dirty, and confirmed by typing the name after a prompt that counts what leaves the game. It writes settings at once and frees the name.
  - Removing keeps all data; `isActive` leaves predictions by or about removed players out of rating and cards. `formerPlayers()` (names found in items, marks or looks) shows them as "↩️" chips that add them back through the draft.
  - Names are document IDs everywhere, so renaming isn't supported (remove and add instead).
- **Founders** (`config/settings.founders`) are **fixed**: seeded from `LEGACY` and never changed afterwards (the rules reject any change to `founders`, and the settings dialog only shows them). They are always admins, can't be removed as players, and alone see the "👑 הגדרות" tab of the settings sheet (`#cfgBox`): title, players, extra admins and family code (`config/secret`).
- **Admins are the raters:** `ratersOf` on the client and `isRater() = isAdmin()` in the rules. `game/state.raters` from older versions is ignored (still accepted, never written).
  - Edits go into a `draft` and are written only by "💾 שמירת שינויים" (`saveDraft`). Leaving with unsaved changes asks first, whichever way: ✕, Esc, a tap outside, or the phone's back button.
  - Destructive tools live in a collapsed "⚠️ אזור מסוכן" `<details>`: backup download (`downloadBackup`, everything this device may read), restore from a backup file (settings, code, game state, marks, looks, and history if empty; predictions and ratings can't be restored under the rules), new-trip wipe and history wipe. Wipes need the typed word "מחיקה" and download a backup first. **Extra admins** (`config/settings.admins`) run the game. The client helpers are `isFounder` and `isAdmin` (`src/store/select.ts`).
- **Identity in the rules:** a device records the name it holds in `members/{uid}.name`, in the same batch as claiming `players/{name}` (the rules check it with `getAfter`). The rules trust `myName()` only together with `owns(myName())`. `iAm()`, `isFounder()`, `isAdmin()` and `isRater()` all build on that, so there are no per-device uid lists to sync. Devices from before the upgrade record their name on load (`recordName`).
- **One settings sheet** (`#setDlg`, from the name button ⚙️), with a tab per role: "👤 שלי" for everyone (emoji, how to play, light or dark, language), "🛠️ ניהול" for admins and "👑 הגדרות" for founders. A player with one tab sees no tab bar. The last tab is remembered on the device. There is no admin mode and no admin panel on the page.
- **The admin tab:** the stepper, then one `.next` card with the phase's single primary button and its choices (size, win, tuning); everything rarer is a fold that stays open while the sheet is (the new card for a player, founders only; ⚠️ the danger zone; 🔓 stuck names). Phase moves return whether they went ahead, and the sheet closes when they did.
- **Destructive actions** take a typed word (`typedWord`: "מחיקה", or "delete" in English), not just `confirm()`: back to rating from play, reset without saving, the new-trip wipe and the history wipe. Removing a player takes the typed name.
- `EMOJIS`: 30 avatars, each with a fixed color, stored in `looks/{player}`. A player without a chosen one gets `autoEmoji(p)`: the emoji at their position in the player list, skipping ones already taken. This keeps the original avatars stable.
- **`EMOJIS` also appears in `firestore.rules` (the looks list). Change both, always.**

## 6. The server

The next home of the game (issue #1), by the template's `SERVER.md`. The server and the site's
side of it are built and tested, and nothing uses them until stage 5 (`CLAUDE.md`, section 13): until then sections 3 to 5 are what is live.
The game's rules are section 3's, with the changes below.

**Who.** Everyone signs in with Google. A family is a _group_, opened by one person, its _owner_,
who invites the others with a link. A person types their name on joining; a name someone holds is
theirs, and nobody can take it. Who may do what is `shared/capabilities.ts`: a **member** writes
predictions and marks a card; an **admin** also rates, runs the phases, frees names and reads the log;
the **owner** also names admins, sets the title, adds and removes players, gives a new card, wipes,
hands the group over (offered, then accepted), exports it and deletes it.

**Joining.** The invite's secret opens the group's title and names, and joining. A new name joins
only in `entry`; a name that waits for its person can be claimed at any time. A freed name keeps its
predictions and loses its role. A new link kills the old one.

**What each one sees** (`worker/src/view.ts`, the only place that decides). The words of a prediction:

| Phase   | Its author | Someone it is about | An admin      | Another member |
| ------- | ---------- | ------------------- | ------------- | -------------- |
| `entry` | yes        | no                  | no            | no             |
| `rate`  | yes        | no                  | yes           | no             |
| `play`  | yes        | no                  | on their card | on their card  |
| `ended` | yes        | yes                 | yes           | yes            |

Who wrote it is told to the raters while rating, and to all at the end. While playing, of another's
card one sees how many cells are marked, and which only when they are also on one's own card. Before
that, everyone sees how many predictions there are about each player.

**The cards** are made on the server, by the same rules, and only when there is a full card for
everyone. A bingo and a full card, and when, are worked out from the marks' own times, which are the
server's: nobody can claim one.

**Moving on.** Each write is for a phase, and is refused whole if the game has left it, even in the
middle of the request. Moving names the phase the person saw, so two admins cannot undo each other.

**Without reception** nothing can be marked (the owner, 2026-11-27). The game still opens as it was
last seen on the device, and the header says there is no reception.

**The group's tab** is for everyone, and shows each only what their role may do: who is in it; for
admins the log; for the owner the name, the invite, the members and, folded, the danger zone, where
a wipe takes the group's name, typed. An invite's link is known only on the device that made it (the
server keeps its hash): elsewhere the owner makes a new one, which ends the last.

**Live.** A group's devices hold an open connection to its room, which only says that something
changed; each then reads the group again as its person may see it. A rater's stars are told once,
when all are given: a reading costs the database about ten rows a prediction.

**Leaving.** One who leaves or is removed in `entry` is out of the game, and their predictions, with
those about them, are put aside and come back with them; one who leaves later leaves a name that
waits. Deleting an account deletes its name, what it wrote and what was written about it; past games
keep its places, with no name. In the middle of a game, a cell whose prediction went is free. An
owner of a group others are in hands it over or deletes it first. An account unused for two years is
deleted the same, and a group it owned passes to whoever has been in it longest, an admin first.

The numbers are in `shared/limits.ts`.
