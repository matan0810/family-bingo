import { MAX_LENGTH, MAX_PLAYERS } from './game/config.ts';

/**
 * Every limit of the server, in one place. The defaults are those of the template's SERVER.md
 * ("Limits"); one that differs says why. The game's own numbers are in game/config.ts.
 */
export const LIMITS = {
  bodyBytes: 32 * 1024,
  /** Names put aside count too, so a group cannot grow without end. */
  membersPerGroup: 40,
  playersPerGroup: MAX_PLAYERS,
  name: MAX_LENGTH.name,
  title: MAX_LENGTH.title,
  text: MAX_LENGTH.text,
  /** The site's message to everyone: read at a glance, on a phone. */
  message: 120,
  /** A problem told of: enough to say what happened, and too short for a story. */
  report: 300,
  /** From one account, and from everyone together. */
  reportsPerDay: 5,
  reportsPerDayInAll: 100,
  /** One is deleted once handled, and in any case within this many days. */
  reportDays: 90,
  /** Keeps dealing the cards within a request's 10 ms of the free plan. */
  predictionsPerMember: 50,
  groupsPerAccount: 10,
  groupsTotal: 2000,
  /** By everyone together: a flood cannot fill the total in a day. */
  groupsPerDay: 100,
  /** Of those one played with, how many are offered for a new game. */
  companions: 30,
  /** An invitation nobody answered goes; the name it was to stays, and waits like any other. */
  invitationDays: 30,
  liveConnectionsPerGroup: 50,
  auditEntries: 1000,
  auditDays: 365,
  /** How long someone put aside can be brought back; then they are deleted for good. */
  removedDays: 365,
  /** An account nobody signed in with or used for this long is deleted. */
  idleYears: 8,
} as const;

/**
 * How many requests Cloudflare's own rate limiters let through in a minute: from one address, or
 * for `WRITE_LIMITER` from one account. They count in memory and store nothing, so no trace of an
 * address is kept in the database. A test holds `worker/wrangler.jsonc` to these numbers.
 */
export const LIMITER_SECONDS = 60;
export const PER_MINUTE = {
  /** Sign-ins started, and codes traded for a session, each counted apart: a family signs in at once. */
  SIGN_IN_LIMITER: 20,
  ERROR_LIMITER: 10,
  USE_LIMITER: 60,
  /** Twice the default: a rater taps through dozens of predictions, each tap a write. */
  WRITE_LIMITER: 120,
  /** Invites shown and joined by, right or wrong: a family joins from one home address. */
  INVITE_LIMITER: 30,
} as const;
export type Limiter = keyof typeof PER_MINUTE;
