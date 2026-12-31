import { writeSaved } from './hooks/storage';

/**
 * The names the site saves under on the device. Every one starts with the repository's name:
 * all of the owner's sites share one origin (matan0810.github.io) and so one storage. A name
 * that changes loses what people saved, so it changes only with code that moves the old value.
 */
const saved = (name: string) => `${__SITE_NAME__}:${name}`;

export const SAVED = {
  language: saved('language'),
  /** Also read by public/theme-init.js, through its tag (vite.config.ts). */
  theme: saved('theme'),
  /** The session of the account signed in. */
  account: saved('account'),
  /** The secret of a sign-in on its way. */
  signIn: saved('sign-in'),
  /** The group on screen, and how it last looked: shown while there is no reception. */
  group: saved('group'),
  view: saved('view'),
  /** My games, as the home screen showed them last. */
  groups: saved('groups'),
  /** Of each group, the game whose results were uncovered here: a second look skips to the end. */
  uncovered: saved('uncovered'),
  /** The emoji to start a game with, once chosen. */
  emoji: saved('emoji'),
  /** How my passport looks, as the server told it last. */
  passport: saved('passport'),
  /** An invite that was opened here and not answered yet. */
  joining: saved('joining'),
  /** The errors this device told of, of this version. */
  errorsSent: saved('errors-sent'),
  /** What this device was counted for today (server/counted.ts). */
  counted: saved('counted'),
  /** Predictions typed and not saved (sheets/drafts.ts): in the tab alone, by who wrote them. */
  draft: saved('draft'),
};

/** What earlier versions left on the device, the copy of the first game among it. */
const OLD_NAMES = [
  'bingo-me',
  'bingo-welcome',
  'bingo-tab',
  saved('me'),
  saved('welcomed'),
  saved('tab'),
  saved('invites'),
];
const OLD_DATABASE = 'firestore/[DEFAULT]/family-bingo-4c8e7/main';

/** Clears it: nothing reads it any more. */
export function forgetOld() {
  for (const name of OLD_NAMES) writeSaved(name, null);
  try {
    indexedDB.deleteDatabase(OLD_DATABASE);
  } catch {
    // A browser that refuses storage has kept none.
  }
}
