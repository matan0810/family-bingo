# Changelog

All changes a player or the owner would notice are recorded here. The format follows
[Keep a Changelog](https://keepachangelog.com/), and versions follow
[Semantic Versioning](https://semver.org/).

Everything before 0.1.0 was published without a version; its history is in git.

## [Unreleased]

### Changed

- On a first visit the opening screen shows while the site is still on its way, and not the logo alone. What is tapped
  meanwhile is done once the site is here.

## [0.14.0] - 2027-01-02

### Added

- Friends, behind 👥 on the home screen: a request to someone you play with, and a yes or a quiet "not now". Friends
  come first when a new game asks who is coming, also once the game you shared is gone. Removing and blocking are quiet too.
- My card: the nickname and the emoji that friends see. It fills them in a new game, on every device.
- A new game asks who is coming, and offers whoever you played with. Their names are in it at once, and an
  invitation waits on their home screen: one tap to join, or not this time. The owner can invite more of them later, from
  the players' page. Whoever is invited and opens the link joins by their name, with nothing to choose.

### Fixed

- On a computer, the list of a game's players was squeezed into three columns.
- A new game's name and its symbols no longer touch.
- A long label no longer spills out of a small button.
- In Hebrew, how many more play a game no longer covers a face on the home screen.
- After opening the passport, the cards of the results, the cards to rate and the next stop on the road keep their look.
- An answer that comes just after signing out is dropped, and not kept on the device.

## [0.13.1] - 2026-12-31

### Added

- The site's admin can stop signing in, or opening new games, when something goes wrong. Whoever is in goes on.

### Changed

- The server notes that an account is in use once a day, not at every request: far fewer writes of the free plan's day.

## [0.13.0] - 2026-12-31

### Added

- About: what the site is, its version, privacy and credits, from the settings and from the first screen.
- How to play has the rules, and questions that open on a tap.
- An error on someone's device reaches the site's admin by itself, with nothing of whose it is.
- The site's admin sees how many devices came in the last week and month, and how many of them signed in, and never
  whose.

### Changed

- The settings begin with how to play, and signing out is last and apart.

- The privacy page opens in a window over the screen, in the site's own look, and no longer leaves the site.
- The button that designs my passport is at the top, beside the ✕; under the book are only the arrows.

### Removed

- The line about unused accounts at the end of the settings: the privacy page says it.

### Fixed

- The rating list and the results no longer slide sideways on the smallest phones (320 pixels wide).

### Security

- The server takes a body only when it says that it is JSON. Any other gets `415`.
- The Google secrets go to the server with no file of them left on the way, and every job has a time limit.
- A development tool (`ws`) is updated past its advisories. It is no part of the site.

## [0.12.1] - 2026-12-30

### Changed

- The passport turns more smoothly: a page follows the finger, a tap on the page turns it (by the binding, back), and quick
  taps are not lost.
- The passport is written in the site's own typeface, lighter, with softer lines and shades.

### Fixed

- The sign-in screen fits the window, on small phones and with the browser's bars in sight too, and no longer scrolls by
  a little. On a phone held sideways the card is beside the words.

## [0.12.0] - 2026-12-29

### Added

- The card on the first screen can be played: a tap marks a cell, three in a line are a bingo with confetti, and
  another card comes.
- My passport is a real little book: a leather cover with foil that opens, a page with my picture and numbers, and pages of
  stamps to turn. On a computer two pages lie side by side, and in the dark look it is night on them.
- Each player designs their own passport: cover, foil, emblem and the land on its pages, or "🎲 Surprise me".
- Each game has a stamp of its own, which its admins design in the settings: shape, colour, typeface and border, or by chance.
- When the results are uncovered, a wooden stamp comes down and leaves the trip's stamp in the passport.
- The licences of the typefaces and the flags go with the site.

### Changed

- At home, my passport (🧳) and the settings (⚙️) are two buttons, each with a window of its own, in place of
  "My account".
- The first visit opens faster on a slow connection: the settings, the account and the other language are
  downloaded after the first screen, and so is the typeface. They are kept for use with no reception.

### Fixed

- A tap anywhere on a game on the home screen opens it, not only on its button.
- A sign-in that Google did not answer, or one of too many in a minute, comes back to the site and says so, in place
  of an empty page.
- A cell marked at the very moment the game ends counts in the history and in the passport.
- Nobody new comes into a game that has just moved on to rating, and two people never hold one nickname or one emoji by
  choosing it at the same moment. One brought back to a game takes another emoji if theirs is in use.
- A nickname that looks empty, or like another's because of hidden signs in it, is refused.
- When someone deletes their account, the others' screens show it at once.
- With slow reception, what is saved late no longer closes, empties or reopens another window: a prediction being typed
  stays, and closing a settings page while it saves leaves it closed.
- Moving to another game while a change in the last one is on its way no longer sticks on "loading".
- When someone was deleted in the middle of a game, the winner is the same on the results screen, in the history, in the
  list of games and on the stamp: a cell whose prediction went counts as marked in all of them.
- A nickname whose player leaves at the very moment they are made an admin does not wait with an admin's rights.
- With no reception, the site's admin page, the log and the invite say so and offer another try, in place of loading for ever.
- Adding a nickname with two quick taps no longer says that it is taken.
- The site's message comes as soon as there is reception again, not minutes later.
- Two quick taps on a game, with the car on its way to it, go in once, so one step back is home.
- My games are read again on coming back to the site, or into reception.
- A sign-in cut off by bad reception says that there is none, and an invite waits for the next try.
- Nothing of a game stays on the device of someone removed from it.
- A line of deleted predictions alone no longer looks like a bingo.
- In Hebrew, one of a thing is said as one: "כוכב אחד", not "1 כוכבים".

## [0.11.0] - 2026-12-29

### Added

- A problem can be told of from the account, or from how to play in a game's settings, in up to 300 characters.
  It is not linked to whoever wrote it, and the site's admin reads it and deletes it once handled.
- A daily check of the server: new failures, and coming close to what is free, told in a GitHub issue
  by numbers alone.
- The site admin's page has a log of what was done there and when, never of whom.

### Changed

- Deleting an account says that a game with nobody else who has an account is deleted whole, and that
  reports of problems stay, with no link to it.
- Limits on requests are Cloudflare's own rate limiters: they count in memory for a minute, and the
  database no longer keeps a hash of any address. New games are limited for everyone together, not by address.

### Fixed

- A prediction typed and not saved yet survives a refresh, not only closing the window.
- The admin's page, the results' picture and the downloads open on the next try when the network dropped
  on the way, with no refresh.

### Security

- The alert that the site is down says which part and a number, with no address.

## [0.10.0] - 2026-12-27

### Added

- Every admin of a game has its invite link, at any time and on any device.
- Every admin can change the game's name and symbols.
- The site's admin has a page: the site in numbers, a message to everyone at the top of the site for as
  long as is chosen, and how the server is. Deleting one person moved into it.

### Changed

- What a player is called in a game is a nickname, not a name.
- An account is deleted after eight years without use, not two, and the account's window says so. A
  game it opened passes to an admin, or with none to another player at random, and the log says so.
- The stamps in the passport look like a passport's: round, in one ink, a little worn and tilted, with
  the day the trip ended. The last four show, and a button opens the rest.

### Removed

- Handing a game over to someone else. Whoever opened a game others are in deletes it before deleting
  their account.

## [0.9.0] - 2026-12-26

### Added

- The site's admin can delete one person of any game for good, for a request that came by email: found
  by the game's name and theirs, both in full.

### Changed

- The results have one button, sharing. Watching the uncovering again and downloading the data are in the
  game's settings.
- How to play is in the game's settings, no longer behind the emoji.
- Someone removed from a game, or who left while predictions were written, can be brought back for a
  year. Then their name, what they wrote and what was written of them are deleted for good.

## [0.8.0] - 2026-12-26

### Added

- Downloading the game's data, as a spreadsheet (Excel) or as JSON, for everyone and in every phase: what
  is open to them then, and after the end everything. There is a button beside the results too.
- A screen of my own in a game, behind my emoji in the header: the emoji, how to play and leaving.

### Changed

- The settings are a short menu: the phase's next step on top, a line for each thing, and a page for
  each line. On a phone they open from the bottom of the screen.
- The game's name and symbols are saved by one button that is always in sight, and it says when they were.
- Every question is asked in a window of the site, not in the browser's alert: what will happen, a
  button named after the act, and Cancel. What deletes is red, and waits for the word to be typed.
- Deleting the account says what goes, what stays, and, when it did not work, that nothing was deleted.
- "Clear for a new trip" is now "Delete all predictions", which is what it does.
- In the account, the look and the language are switches with every option in sight, and installing has a
  small button that opens the device's own offer at once. An iPhone, which has none, gets the steps.
- An emoji, in the account and in a game, shows in large and is kept by a save button.
- Writing predictions is one simple list: a card for each person with what you wrote about them. ＋ opens
  a window for the words; a tap on a prediction edits or deletes it.
- A stamp in the passport has its trip's name and place beside it, no longer squeezed inside.

### Fixed

- A new wording for a prediction is no longer lost when saving it fails: the window stays open.
- A message shows over an open window, not behind it.

### Removed

- The greeting over the predictions and the rating, and the count of predictions about each player.
- "Another round". An ended game stays as it ended, and another trip is a new game.
- The owner's backup file: the download replaces it.

## [0.7.0] - 2026-12-25

### Added

- Uncovering the results at the end, once on each device: from the last place to the first, as a race,
  or as cards to turn over. The admins choose which in the game's settings, also after the end.
- Marking by a long press on the cell, with a moment to undo. A tap still opens the prediction.
- Rating as a deck of cards: drag right for stars, left for dull, or use the buttons or the keys 0 to
  3, and go back to the last one. The list is still there, folded.
- On a computer, the arrows move on the bingo card and holding the space bar marks.
- After the end, a small card opens in large.
- My passport, in my account: trips, marks and wins, and a stamp for each trip that ended.
- Symbols for a trip, up to three: scenes and the flags of all countries. They mark it on the road and
  on its stamp. Flags show on Windows too.
- A default emoji, in my account, to start every new game with. How to play opens from there too.

### Changed

- My games are stops on a road, with a car that drives to the one in hand.
- Every screen on a computer is of one width, so the header no longer jumps. In a new game the way
  back is in the header, as everywhere.
- My account is one clean list. Deleting the account is a small link at its end, and still takes a
  typed word.
- The confetti waits for the winner to be uncovered.

### Fixed

- The privacy page is linked beside every sign-in button, also on an invite and after a sign-in failed.
- A wrong word in the question before a game is deleted.

## [0.6.0] - 2026-12-25

### Added

- A home screen, my games, with how each stands: its phase, my card in small and who is first. Every
  game has a way back to it.
- Sharing the results: one button makes a picture of the winning card and the places, and opens the
  phone's own sharing. It is made on the device, with no prediction's words.

### Changed

- The results: the winning card, large, then everyone's in small, the moments of the trip, and the
  rest folded.
- The settings are the game's alone, in two tabs, the game and its players. The look, the language
  and the account moved to the home screen.
- "A new game" after the end is now "a new round": a quiet button that says what is kept.
- A game is called a game everywhere, no longer a group.
- Freeing a name, for someone who lost their Google account, moved from the bottom of the admin's
  tab to the ⋯ by the name, in the players' tab.

### Removed

- The game's own welcome screen, from the logo: the home screen took its place.
- Firebase, the first game's home: its code, its rules, their tests and the import. What it left
  on a device is deleted at the next visit.

## [0.5.0] - 2026-12-24

### Added

- A new account starts with a welcome and one button, to open a group.
- The look and the language can be chosen before there is a group, by the name at the top.
- The first game can be brought over from Firebase, once, into a new group: predictions, cards,
  marks and past games.

### Changed

- My groups and opening one look like the rest of the site; the account is no longer a fold under them.

### Fixed

- A fold inside an open one no longer points as if it were open too.

## [0.4.0] - 2026-12-24

### Added

- Sign-in with Google, instead of the family code: a name belongs to its person, on any phone.
- Groups: whoever opens one invites the family with a link, chooses who else runs the game, and can
  hand the group over. A person can be in several.
- A log of who did what in the group, for those who run it.

### Changed

- The game moved from Firebase to a server of its own, and starts there anew. What was in Firebase
  stays there.
- With no reception the card opens as it was last seen, and marking waits for reception.
- The site's code is half the size to download.

### Security

- Each player is sent only what they may see, and only the server says who won and when.
- The page speaks only to the game's server.

## [0.3.0] - 2026-12-24

### Added

- English, beside Hebrew. The site starts in the browser's language, and the settings change it.
- A choice of light or dark, in the settings; until then the site follows the device.
- A link card: a chat shows the game's name and picture for its address.
- The phone's back button closes the settings and "how to play".
- The game's next stage, server and site: sign-in with Google, a group for each family with its
  invite link, roles, a log and live updates. Built and not switched on: the game stays on Firebase.

### Changed

- The whole site is rewritten in React, with the same look and the same game.
- On a computer the game uses the whole window: the card is large and the scoreboard stands beside it,
  the predictions I wrote beside the form, and the welcome screen beside a large card. Buttons answer
  the mouse. The phone's screens stay as they were.
- The site waits for no other site: fonts and code are its own. Only the game's data is Firebase's.
- Players' names and warnings in colour are a little darker (lighter in the dark), so they read well.

### Fixed

- A long game title wraps on the welcome screen, instead of running off it.
- A long message at the bottom of the screen wraps, instead of running off it.
- Installing the game no longer clears the offline copies of the owner's other sites.
- The cards show the last wording of a prediction, not the one a rater read before it was changed.
- "Also on your card" works in every game, not only in the first since the site was opened, and goes
  when a new card replaces the old one. A cell of the old card can no longer be marked.
- With no reception, a changed wording shows at once, and logging out does not get stuck.
- Selecting text and letting go outside the window no longer closes it and loses what was typed.
- The raters' progress no longer counts ratings of deleted predictions.
- A connection failure at the family code is no longer called a wrong code.

### Security

- A Content Security Policy: the page runs only its own code and speaks only to Firebase.

## [0.2.0] - 2026-12-24

### Added

- The version, at the bottom of the settings.

## [0.1.0] - 2026-12-24

### Added

- The admin chooses how the game is won when making the cards: a full card, or the first line.
  (The first line needs the newer Firestore rules to be published.)
- A founder can give a player a new card in the middle of a game.

### Changed

- One settings sheet, with a tab for each role; everyone sees only what they may do.
- Wiping and resetting ask for a typed word first.
