# Changelog

All changes a player or the owner would notice are recorded here. The format follows
[Keep a Changelog](https://keepachangelog.com/), and versions follow
[Semantic Versioning](https://semver.org/).

Everything before 0.1.0 was published without a version; its history is in git.

## [Unreleased]

### Added

- English, beside Hebrew. The site starts in the browser's language, and the settings change it.
- A choice of light or dark, in the settings; until then the site follows the device.
- A link card: a chat shows the game's name and picture for its address.
- The phone's back button closes the settings and "how to play".

### Changed

- The whole site is rewritten in React, with the same look and the same game.
- The site waits for no other site: fonts and code are its own. Only the game's data is Firebase's.
- Players' names and warnings in colour are a little darker (lighter in the dark), so they read well.

### Fixed

- A long message at the bottom of the screen wraps, instead of running off it.
- Installing the game no longer clears the offline copies of the owner's other sites.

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
