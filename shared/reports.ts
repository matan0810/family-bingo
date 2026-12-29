import { num, oneOf, shape, str, type Read } from './check.ts';
import { STATUSES } from './game/config.ts';
import { LIMITS } from './limits.ts';

/**
 * A problem a person tells of in their own words, with the screen and the version it was on. It
 * holds nothing of whose it is: no account and no game, and the day alone, so that no time of it
 * can be set beside a time of theirs.
 */
export interface Report {
  words: string;
  screen: (typeof REPORT_SCREENS)[number];
  version: string;
}
/** Home, or a game by its phase: a closed list, so an address with an id can never be one. */
export const REPORT_SCREENS = ['home', ...STATUSES] as const;

/** One waiting on the admin's page. */
export interface AdminReport extends Report {
  id: number;
  /** `2026-12-27`, by UTC. */
  day: string;
}
/** The newest the admin's page lists. */
export const ADMIN_REPORTS_MAX = 200;

/** Both ends read these the same; the words are cleaned by who takes them (requests.ts). */
export const reportFields = {
  screen: oneOf(REPORT_SCREENS),
  version: str({ max: 20, pattern: /^\d+\.\d+\.\d+$/ }),
};
export const readAdminReport: Read<AdminReport> = shape<AdminReport>(
  {
    ...reportFields,
    words: str({ max: LIMITS.report }),
    id: num({ min: 1, max: Number.MAX_SAFE_INTEGER, int: true }),
    day: str({ max: 10, pattern: /^\d{4}-\d\d-\d\d$/ }),
  },
  {},
);
