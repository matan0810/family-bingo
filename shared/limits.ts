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
  /** Keeps dealing the cards within a request's 10 ms of the free plan. */
  predictionsPerMember: 50,
  groupsPerAccount: 10,
  groupsTotal: 2000,
  groupsPerAddressPerDay: 5,
  /** Twice the default: a rater taps through dozens of predictions, each tap a write. */
  writesPerMinute: 120,
  /** A family joins from one home address, a try for each phone and then some. */
  joinsPerHour: 30,
  wrongInvitesPerHour: 10,
  liveConnectionsPerGroup: 50,
  auditEntries: 1000,
  auditDays: 365,
  /** How long someone put aside can be brought back; then they are deleted for good. */
  removedDays: 365,
  /** An account nobody signed in with or used for this long is deleted. */
  idleYears: 8,
} as const;
