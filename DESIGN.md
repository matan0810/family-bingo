# Family bingo: design

What the game does and why: the rules, the numbers and the behaviour. A change to any of them is
made here first (CLAUDE.md, section 4). How data is kept and guarded is in `SECURITY.md`; the
players' guide, in Hebrew, is `docs/guide.he.md`.

## 1. Scope

| In                                                          | Out                       |
| ----------------------------------------------------------- | ------------------------- |
| Groups, each with a game at a time, on everyone's own phone | Playing against strangers |
| Guesses, ratings, personal cards, a summary, a history      |                           |

## 2. Look

Playful and warm, on a phone first: big rounded cards, the Secular One display face, each
player in the colour of their emoji. The tokens are in `src/styles/global.css`, light and dark; the site follows
the device until the visitor chooses in the settings. A player's colour as text is mixed with the
ink until it reads (`--c-text`). The interface is in Hebrew, right to left, gender-neutral where
possible and addressed to everyone ("לוחצים", "בוחרים"), and in English; it starts in the
browser's language (`src/i18n/strings.ts`), and the settings change it. What players write stays as
they wrote it. From 900px wide (`src/styles/desktop.css`) each phase's two groups stand side by side: what is being
done now, large, and what goes with it. Every screen there is as wide as the next, so the header does not move between them. Whatever moves has a still form for `prefers-reduced-motion`, and whatever is dragged or held has a button and a key too. Tap targets are at least 44px. One primary button per phase; rare
tools have pages of their own; each role sees only its own lines.

## 3. The game (its phases)

1. **entry**: each player adds predictions `{about, text}`: about one subject (optionally with involved people) or a general event, never about themselves. **Secrecy:** a player sees only the predictions they wrote. The server enforces this, not just the UI. Authors can edit (✏️) and delete (🗑️) their own predictions. The screen (the owner's choice, 2026-12-25) is a card for each other player and one for a general event, each with what I wrote about them: the head writes another, a prediction opens to edit or delete. Who else it is about waits behind a button. What is typed is kept when the window closes, and the window stays open when saving failed.
2. **rate** (fixed phase): **the admins (the owner included) are the raters**; there is no rater picker. Each rater gives 0–3 stars (🥱 = 0) to predictions that are neither about them nor written by them. They come as a deck, one card at a time: dragged right for stars (further for more, `game/drag.ts`), left for 🥱, or by the buttons or the keys 0 to 3, with a way back (Backspace); right means more in both languages. All of them are also in a list, folded. No adding or deleting, but authors can still edit their text, and raters can send the author a wording suggestion (✏️) that the author accepts or declines. Pending suggestions are dropped when the phase ends. From `play` on, texts are locked.
3. **play**: the admin picks the board size (2×2, 3×3, 4×4 or 5×5) and the win condition (`WINS`: `full` = a full card, the default; `line` = the first bingo) and makes the cards (see "Cards" below). A long press on a cell fills it from the finger and marks it, or takes the mark off, and a message offers to undo; so does holding the space bar, and the arrows move between cells (`hooks/hold.ts`). A tap opens the cell with the full text and the same choice as a button, so a stray tap never marks (also after the game, read-only). A row, column or diagonal is a bingo, and a full card is a blackout; which one wins is said in the rule line, the banner, the scoreboard's badges and the toast. **New card for one player** (the owner only, in play only): a page of the settings. It acts at once, after a confirm: a card of the same size, the best of a few draws against the old one, with no marks; that player's device says "🎲 קיבלת כרטיס חדש!". **"גם אצלך!"**: when another player marks a cell that is also on my card and not marked here, a bar offers to mark it with one tap (once per cell in a game). Toasts and confetti show for everyone, and a live scoreboard shows places 🥇🥈🥉.
4. **ended**: only the admin ends the game (a win does not end it; `win` is kept in the ended state). Results (and the prophets table) go to the history. **Uncovering:** each device uncovers a game's results once, in the way the admins chose in the settings (`CEREMONIES`): `places`, the default, from the last place to the first; `race`, everyone drives to a flag; `cards`, face down, turned in any order. It can be skipped, or repeated from the settings, and until then neither the page nor the home screen names the winner. With nothing marked there is none. The choice may change after the end. Then everyone sees the winning card, large and tilted, with the winning line lit (the cards side by side when the first place is shared; none when nothing was marked), then everyone's card in small, by place. A small card opens in large, and shows on each cell the emoji of whoever it is about, never its words. Below are the moments of the trip (`endStats`: fastest, whose predictions came true most, marked by most players, most predictable subject, best-rated that never happened), one's own card read-only, and folded: "🔮 נביאי המשפחה" (a point to the author of every prediction someone marked), "🎭 מי ניחש מה" (the reveal: every prediction on a card with its author) and "📜 יומן הטיול" (the marks by time). **The reveal:** in `ended` every member may read every text, including ones about themselves. **Sharing:** one button makes a picture of 1080×1350 on the device (`src/ui/picture.ts`): the winning card, the names and the places, no prediction's words. A phone opens its own sharing with it, a computer saves it; the server never gets it. An ended game stays as it ended: another trip is a new game (the owner, 2026-12-25). **Taking it home:** a page of the settings, in every phase, saves the game as a spreadsheet or as JSON (`src/download/`), made on the device of what the server told this person: the results, the cards and who wrote what only once the game ended, and the log only for whoever may read it.

The admin can move backwards with a confirmation each time: rate → entry, entry → rate, and play → rate (which wipes the cards and marks). Ratings always survive.

**Places** (`scoreRows(players, marks, win)`): with `full` (`byPlace`), a blackout comes first (earliest `blackoutAt` wins), then more marks, then having a bingo (earliest `bingoAt`). With `line` (`byLine`), a bingo comes first (earliest `bingoAt`), then more marks. Ties share a place.

**Card weights:** `weightOf(i) = item.weight × (avgStars + 0.5)^power` (power from the tuning, 2 by default), where an unrated prediction counts as 1.5 stars. `item.weight` is the manual-priority hook; keep it.

**Cards (`makeCards(N)`):** all weighted draws without replacement (`draw`), from `poolFor(p)` (active predictions not about or involving `p`):

1. **Shared moments:** one small "hot" set is drawn from all active ones; each card first takes `k` of them (those allowed for its owner), so some events hit several cards at once. The smaller the set relative to `k`, the more crossings.
2. **Variety:** the rest is drawn with a cap per subject (`subjectOf(i)`, general events as one bucket) of `ceil(N / subjects in the pool) + extra`. When nothing under the cap is left, the cap is ignored rather than leaving cells empty.
3. **Shuffle:** positions are shuffled, since drawing by weight puts the strongest predictions first (they would crowd the top rows).
4. **Enough predictions (📊 `#enough`, a page of the settings in entry and rate):** per board size, from the smallest `poolFor` across players: ✅ at 2.5× the cells, 👌 at 1×, ❌ below.
5. **Tuning (`TUNE`):** the admin picks, in a collapsed "🎛️ כוונון הכרטיסים" before generating, three levels (middle = default): crossings (`k = round(N·f)`, hot set `k·h`), how much stars count (the power 1/2/3), and subject variety (cap extra ∞/1/0). It lives in memory only. While open, `cardStats` averages a few dry runs of `makeCards` into a preview: cells two cards share, and the most cells one person gets on a card.

## 4. Addresses

`#/` is the home screen: my games, or a welcome when there are none. Before signing in, its
card is there to play with (`src/server/LiveCard.tsx`): one cell is marked, the middle one beckons, three in
a line are a bingo, and then another card comes; nothing of it is kept or sent. Over it open `#/new` (a new
game), `#/friends` (and `#/friends/card`, how they see me), `#/passport` (my trips; `#/passport/stamps` at the last stamp, `#/passport/design` for its look), `#/account` (the settings at home: the look, the language, installing, the account; over it `#/account/how`, `#/account/emoji`, `#/account/report` and `#/account/admin`), and `#/game`, the game last
entered. Over the game open `#/how` (how to play), `#/me` (my emoji and leaving) and `#/settings`, with a page for each thing under it (`PAGES`,
`router/route.ts`) and `#/settings/how`. The
phone's back button goes one step up; ✕ closes the whole window. A cell, an emoji or a wording is
chosen in a dialog with no address.

On a first visit this screen is within the page itself, in both languages, and shows before the site's code is here
(`src/early/`): a cell tapped there is marked at once, and another button pulses until the code comes and does what it
asks for. Whoever is signed in, came by another address such as an invite, or has the site on the device already, sees
the logo until then, and never a sign-in that is not theirs.

`#/about` and `#/privacy` open over any screen, which stays as it was under them (`ANYWHERE`, `router/route.ts`). After a
refresh they are over the first screen.

**How to play** is a window with the steps, the rules, and questions that open on a tap (the owner, 2026-12-30), and not a page of
its own. The players' whole guide is `docs/guide.he.md`.

There are also `#/join/<group>/<secret>` (an invite: kept on the device and at once replaced by
`#/join`, so the secret stays out of the history and of the way to Google) and `#/signed-in`, where
Google's sign-in comes back. Any other address is the home screen.

**The home screen** belongs to no game. It is a road: each game is a stop on it with its phase, how it stands (what I
wrote; what I marked and who is first), my own card in small and its people. A game being played
comes first, with the strong button; one whose results wait to be uncovered has it too. The last stop opens a new game. A car stands at the stop in hand. The road fills the window, so one game does not look lost. They are read again on
coming back to the site or into reception; with none it lists them as last seen.

## 5. People and settings

- **No names are in the code.** The title, the players and their roles are the group's (section 6). A game without a title shows the site's name.
- **What is mine in every game** is in the settings at home (⚙️), as lines of one kind: how to play, the look, the language, a default emoji, installing, then telling of a problem and about, then signing out apart, and small at the end the privacy page (the one the owner's sites share, read into a window over any screen, `src/privacy/`; where it does not come, a link to it), and deleting the account (which takes a typed word). **About** (`src/about/`) says what the site is, its version, privacy and credits, to anyone. Beside them, behind 🧳, is **my passport**: a book of its own (below). It holds the games I am still in. A trip whose results were not uncovered on this device says only that. The look and the language are chosen among options that are all in sight, and an emoji, here and in a game, is kept by a save button. **The default emoji** is kept on the device, or is that of my card once I have one (section 6, "Friends"), and is taken on opening or joining a game, unless the name had one already or someone else has it. **A trip's symbols** are up to three emojis out of a closed list (`game/symbols.ts`: scenes, and every country's flag, found by name; Windows, which draws none, gets a font of ours for them), chosen when opening the game, or in its settings by an admin. They stand on its stop on the road, in place of the phase's emoji, and on its stamp. A finished game keeps its own; changing them after the end changes that game's too. **What is a game's** is in its settings (⚙️), and what is mine in this game behind my emoji beside it. There is no admin mode and no admin panel on the page.
- **The passport** (the owner's choice, 2026-12-29) opens closed: a leather cover, which opens by a tap. A page follows
  the finger and falls back if let go early (`turning.ts`); a tap on it turns it, by the binding back; what is asked for while a page moves follows it. Then my page:
  my emoji as the photo, my name, trips that ended, marks (a game being played counts too), wins, since when and the last trip. Its heading says it is a game's passport.
  Then the stamps, a trip each, the first first, six to a page (`PER_PAGE`), so that one never moves once it is
  there; one or two alone are larger. A page at a time on a phone, two side by side from `wide.ts`'s width. The pages have a land
  drawn on them, which in the dark look is at night, and a car drives along their bottom as they turn.
- **Its look** is each player's: cover, foil, emblem and land, out of `shared/passport.ts`, or by chance, kept in
  the account. Who did not choose has one by chance that stays (by the account's id).
- **A game's stamp** is the same for all its players but for the place or the win on it. Its admins choose shape, ink,
  typeface and border (`shared/game/stamps.ts`), or chance, in the settings; the picture is the trip's symbols (🚗 without).
  Not chosen, it is by chance and stays. Another choice after the end changes it in
  every passport. The title is parted into up to three lines, as large as the shape has room for (`fit.ts`).
- **The stamping:** once I uncover a game's results, a wooden stamp comes down on my passport. Once on a device, never when the
  results are shown again, and it can be closed at any moment.
- **The settings** (the owner's choice, 2026-12-25) open from the bottom edge on a phone and in the middle on a computer. On top, for whoever runs the game, one `.next` card with the phase's single button; making the cards has a page of its own. Under it a line for each thing, with how it stands now, each to its page: what a role may not do, or what is not for this phase, is not there (`SettingsSheet.tsx`, `NEEDS`). What deletes is one line apart. A page with something to write has one save button, always in sight. A phase move that went ahead closes the window.
- **Questions** are asked in the site's own window (`ui/ask.ts`), never the browser's: the question, what will happen, a button named after the act, and _Cancel_, which has the focus. If the game moved on while a question stood, its answer does nothing.
- **Destructive actions** take a typed word, and their button is red and off until then: back to rating from play and reset take "מחיקה" ("delete" in English); a wipe, or deleting the group, its name.
- **Freeing a name** is for someone who lost the account they joined with: behind ⋯ by the name, in the players' page. An admin's name is freed by the owner alone.
- `EMOJIS`: 30 avatars, each with a fixed color. A player without a chosen one gets the emoji at their position in the player list, skipping ones already taken (`emojiFor`).

## 6. The server

The home of the game, by the template's `SERVER.md`.

**Who.** Everyone signs in with Google. A family is a _group_, opened by one person, its _owner_,
who invites the others with a link. A person types their nickname on joining; one someone holds is
theirs, and nobody can take it. Who may do what is `shared/capabilities.ts`: a **member** writes
predictions and marks a card; an **admin** also rates, runs the phases, frees nicknames, sends the
invite, sets the game's name and symbols, and reads the log; the **owner** also names admins, makes a
new invite, adds and removes players, gives a new card, wipes, and deletes the group. A group is never
handed over (the owner, 2026-12-26).

**Joining.** The invite's secret opens the group's title and names, and joining. A new name joins
only in `entry`; a name that waits for its person can be claimed at any time. A freed name keeps its
predictions and loses its role. A new link kills the old one. A nickname has letters one can see, and nobody else's in the game.

**Inviting whoever one played with** (the owner, 2026-12-31). A new game asks who is coming, and offers everyone with an
account who is in a game with its owner now, once each, by the name and emoji of the last game they share, up to
`LIMITS.companions`: never one who left, nor a name nobody holds. Whoever is chosen has a name in the game at once, which
waits like any other, so guesses about them can begin; a namesake gets a number, and an emoji is given once. The invitation is a
stop on their home screen, before their own games: the game's name, its symbols and whose it is.
_Join_ gives them that name, in any phase until the game ends; so does the game's link, which then asks for
no name. _Not this time_, once asked, is the same as leaving: in `entry` the name is out of the game. Later, while predictions are written, the owner may invite
more from the players' page: nobody who is in or invited, nor a name the game had, so whoever said no is not asked again by it.
An invitation nobody answered goes after `LIMITS.invitationDays`, and the name stays. Nothing is sent outside the site:
whoever does not open it does not know, and the link is for them. Friends are offered first, whether or not we share a game,
and nobody has to be one to be invited.

**Friends** (the owner, 2027-01-01; the whole plan is [#12](https://github.com/matan0810/family-bingo/issues/12)). A friendship is
of two, and takes a yes. They open from 👥 beside 🧳 and ⚙️, with the number of requests that wait for me; where the
site's name does not fit beside three buttons, its mark stands there alone.

- **A request** goes only to someone I share a game with now. If they had asked me, it is a yes at once. _Not now_ is quiet: whoever
  asked sees a request that waits, as before, and cannot ask again until it goes, after `FRIEND_LIMITS.requestDays`. Whoever
  refused may still ask, and then it is a yes.
- **My card** is a nickname and an emoji, asked for at the first request I send or accept, and filled from my last game.
  Nobody needs one to play. Friends see it, and so does whoever I asked; whoever was asked shows nothing of theirs before their yes.
  It fills my nickname and emoji in a new game.
- **Removing** is quiet, and for both. **Blocking** ends what was between the two, and keeps each out of the other's list: no
  requests and no invitations by name, either way. A game they share goes on, and a game's link still works.
- **The screen** (the owner, 2027-01-02, who found a list with ⋯ confusing, and turned down a minibus of friends): a request
  with its two answers, a line of how friends see me, and everyone else as a tile. A friend's is coloured, and a tap opens removing and
  blocking under it; whoever may be added is white, and the tap is the request. Blocking is small, at the end.
- A friend never sees my games, when I was here, or my other friends. There is no search for people, no chat and no public profile.
- The limits are `shared/friends/limits.ts`.
- **A part that can come out.** All of it is in folders of its own (`friends/` in `shared/`, `worker/src/`, `worker/test/` and
  `src/server/`), and knows nothing of the game: who shares a group with whom it asks of `worker/src/companions.ts`. So it can
  move to the template, for the projects that want it.

**What each one sees** (`worker/src/view.ts`, the only place that decides). The words of a prediction:

| Phase   | Its author | Someone it is about | An admin      | Another member |
| ------- | ---------- | ------------------- | ------------- | -------------- |
| `entry` | yes        | no                  | no            | no             |
| `rate`  | yes        | no                  | yes           | no             |
| `play`  | yes        | no                  | on their card | on their card  |
| `ended` | yes        | yes                 | yes           | yes            |

Who wrote it is told to the raters while rating, and to all at the end. While playing, of another's
card one sees how many cells are marked, and which only when they are also on one's own card. Before
that, the server tells everyone how many predictions there are about each player; no screen lists
them, and the settings show the admins how many each player's card can draw from.

**The cards** are made on the server, by the same rules, and only when there is a full card for
everyone. A bingo and a full card, and when, are worked out from the marks' own times, which are the
server's: nobody can claim one.

**Moving on.** Each write is for a phase, and is refused whole if the game has left it, even in the
middle of the request. Moving names the phase the person saw, so two admins cannot undo each other. A mark
that arrives as the game ends counts: the results are worked out again with it.

**Writing.** What is typed and not saved waits in the tab, for each person it may be about: through closing the
window, a refresh, or a session that ended.

**Without reception** nothing can be marked (the owner, 2026-11-27). The game still opens as it was
last seen on the device, and the header says there is no reception.

**The players' page** is for everyone, and shows each only what their role may do: who is in it, and for
the admins the invite, and for the owner the members. The server keeps the invite's secret sealed, so any
admin can send the link at any time, from any device. A game with no link kept gets a new one when an admin
first opens that page. Only the owner makes a new one, which ends the last.

**Live.** A group's devices hold an open connection to its room, which only says that something
changed; each then reads the group again as its person may see it. A rater's stars are told once,
when all are given: a reading costs the database about ten rows a prediction.

**Leaving.** One who leaves or is removed in `entry` is out of the game, and their predictions, with
those about them, are put aside and come back with them within a year (`LIMITS.removedDays`), without their emoji if another took it; then
the clean-up deletes them for good. One who leaves later leaves a name that waits, in sight, for as
long as the group does. Deleting an account deletes its name, what it wrote and what was written about it,
and the same of a name that waits for it by an invitation; past games
keep its places, with no name. In the middle of a game, a cell whose prediction went is free: it counts as marked, on the screen, in the
results and in the list of games alike. An
owner of a group others are in deletes it first. An account unused for eight years
(`LIMITS.idleYears`; never the site's admin's) is deleted the same, and the privacy page says so. A
group it owned passes to the admin who has been in it longest, or with none to another with an account,
at random; the log says so. With nobody else who has an account, it is deleted.

**The site's admin** (`ADMIN_USERS`; the owner, 2026-12-26 and 27) has a page, `#/account/admin`, behind a
line of the account that only the admin sees. To anybody else it gives their account's code, which is what
`ADMIN_USERS` takes. On it, in this order:

- **The site in numbers:** games, those on the road now, trips that ended, accounts, and those used in the
  last 30 days. Sums alone: no game's or player's name, and nothing anyone wrote. With them, how many devices came
  in the last 7 and 30 days, and how many of them signed in: each device once a day, never the admin's, nor one
  whose browser asks not to be followed.
- **Problems people told of,** newest first, each until it is marked as handled, which deletes it. Anyone signed in
  tells of one in `#/account/report`, or in a game from the end of how to play (`#/settings/report`; the
  settings' menu has no room for one more line on a phone). A note beside the field asks for nothing
  personal and says that nobody can be answered.
- **A message to everyone:** one line at the top of every screen, for whoever is signed in, in Hebrew and if wanted
  in English, for 1, 3, 7 or 30 days. It goes by itself, or is taken down sooner. The site asks for it when
  it opens, and on coming back to it after five minutes.
- **The server:** the versions of the site and of the server, when the server was deployed, how much of the
  free database is used, and its own failures of the last 90 days: which address, what kind and how often,
  never who met them. New ones are also told once a day in a GitHub issue, by how many alone.
- **Errors on visitors' devices,** the last met first, each until it is marked as handled: what fell and where in the
  site's files, the screen, the versions and the browsers, and on how many devices. Never whose.
- **The log:** what the admin did here and when, newest first, for a year, folded: a message put up or taken
  down, a person deleted, a problem or an error handled, something stopped or allowed again. Never whom, nor which game: whoever asked to be deleted is not kept in it either.
- **Stopping,** for when something goes wrong, folded unless something is stopped: signing in, for everyone but the
  site's admin, and opening new games. Each is asked about first and stays until it is allowed again. Whoever is
  signed in goes on, and so do the games there are and joining them.
- **Deleting one person** for good at once, for a request that came by email, folded away. Both the game's
  name and the person's are typed in full; the answer is when each such game was opened and how many play
  it, never a list of games, nor what anyone wrote. Anyone but the owner of the game can be deleted, in any
  phase: playing, waiting, or put aside.

**What is left of someone deleted for good,** in each of these ways: their place in past games and
their lines in the group's log (until the log's own time is up), both without the name. Their name
inside a prediction somebody else typed is that prediction's words, and stays.

The numbers are in `shared/limits.ts`.
