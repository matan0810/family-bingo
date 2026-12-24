import { readSaved, writeSaved } from './hooks/storage';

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
  /** The name this device plays as. */
  me: saved('me'),
  /** Whether the welcome screen was seen. */
  welcomed: saved('welcomed'),
  /** The last tab open in the settings. */
  tab: saved('tab'),
};

/** What 0.2.0 and earlier saved under, before the names began with the repository's. */
export const OLD_NAMES: Record<string, string> = {
  'bingo-me': SAVED.me,
  'bingo-welcome': SAVED.welcomed,
  'bingo-tab': SAVED.tab,
};

/** Moves what an earlier version saved to today's names; what is there already wins. */
export function moveOldNames() {
  for (const [old, now] of Object.entries(OLD_NAMES)) {
    const value = readSaved(old);
    if (value === null) continue;
    if (readSaved(now) === null) writeSaved(now, value);
    writeSaved(old, null);
  }
}
