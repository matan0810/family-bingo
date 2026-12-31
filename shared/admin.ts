import { bool, list, num, oneOf, orNull, safely, shape, str, whole, type Read } from './check.ts';
import { ADMIN_ERRORS_MAX, readAdminError, type AdminError } from './errorReport.ts';
import { ID } from './ids.ts';
import { ADMIN_REPORTS_MAX, readAdminReport, type AdminReport } from './reports.ts';
import { readMessage, type SiteMessage } from './site.ts';
import { readAdminUse, USES, type AdminUse } from './usage.ts';

/** The site in numbers: sums alone, never a name, nor who is in which game. */
export interface Totals {
  games: number;
  /** On the road now. */
  playing: number;
  /** Trips that ended, and are in their games' history. */
  finished: number;
  accounts: number;
  /** Those used in the last `MONTH_DAYS`. */
  active: number;
}

/** A failure of the server: at what address, of what kind and how often; never who met it. */
export interface Failure {
  where: string;
  kind: string;
  times: number;
  lastAt: number;
}
export const FAILURES_SHOWN = 20;
/** One that has not come back for this long is deleted. */
export const FAILURE_KEEP_DAYS = 90;
/** A day's count of refusals is kept this long; the daily check reads yesterday's. */
export const REFUSAL_KEEP_DAYS = 30;

export interface Health {
  /** What the server runs and since when; null for one that was not deployed. */
  version: string | null;
  deployedAt: number | null;
  /** The database's size; null where it is not told. */
  bytes: number | null;
  failures: Failure[];
}

/** What the admin does, as the log keeps it: the act and its time, never of whom. */
export const SITE_ACTIONS = [
  'message.set',
  'message.clear',
  'person.delete',
  'report.done',
  'error.done',
  'sign-in.stop',
  'sign-in.resume',
  'games.stop',
  'games.resume',
] as const;
export type SiteAction = (typeof SITE_ACTIONS)[number];
export const isSiteAction = (value: unknown): value is SiteAction =>
  SITE_ACTIONS.some((action) => action === value);
export interface SiteLogEntry {
  at: number;
  action: SiteAction;
}
export const SITE_LOG_SHOWN = 100;

/** What the admin's page shows (`GET /admin`). */
export interface AdminOverview {
  totals: Totals;
  stopped: Stop[];
  /** How many devices came, and never which. */
  uses: AdminUse[];
  message: SiteMessage | null;
  health: Health;
  /** Newest first. */
  log: SiteLogEntry[];
  reports: AdminReport[];
  /** On visitors' devices, the last met first. */
  errors: AdminError[];
}

/** What the admin may stop, each by itself, when something goes wrong. Whoever is in goes on. */
export const STOPS = ['sign-in', 'games'] as const;
export type Stop = (typeof STOPS)[number];

/** Someone the admin looked for by name (`POST /admin/people`): only what tells namesakes apart. */
export interface FoundPerson {
  id: string;
  /** When their game was opened, and how many play it. */
  openedAt: number;
  players: number;
  /** The game's owner, who is not deleted this way. */
  owner: boolean;
}
export const ADMIN_FOUND_MAX = 20;
export const readFoundPeople = list(
  shape<FoundPerson>(
    {
      id: str({ max: 22, pattern: ID }),
      openedAt: num({ min: 0, max: 1e14, int: true }),
      players: num({ min: 0, int: true }),
      owner: bool,
    },
    {},
    { open: true },
  ),
  { max: ADMIN_FOUND_MAX },
);

const readEntry = shape<{ at: number; action: string }>(
  { at: whole, action: str({ max: 40 }) },
  {},
  { open: true },
);
/** A later server may know acts that this version has no words for: they are left out. */
const readLog: Read<SiteLogEntry[]> = (value, path) =>
  list(readEntry, { max: SITE_LOG_SHOWN })(value, path).flatMap(({ at, action }) =>
    isSiteAction(action) ? [{ at, action }] : [],
  );
const read = shape<AdminOverview>(
  {
    totals: shape<Totals>(
      { games: whole, playing: whole, finished: whole, accounts: whole, active: whole },
      {},
      { open: true },
    ),
    stopped: list(oneOf(STOPS), { max: STOPS.length }),
    uses: list(readAdminUse, { max: USES.length }),
    message: readMessage,
    health: shape<Health>(
      {
        version: orNull(str({ max: 20 })),
        deployedAt: orNull(whole),
        bytes: orNull(whole),
        failures: list(
          shape<Failure>(
            { where: str({ max: 100 }), kind: str({ max: 60 }), times: whole, lastAt: whole },
            {},
          ),
          { max: FAILURES_SHOWN },
        ),
      },
      {},
      { open: true },
    ),
    log: readLog,
    reports: list(readAdminReport, { max: ADMIN_REPORTS_MAX }),
    errors: list(readAdminError, { max: ADMIN_ERRORS_MAX }),
  },
  {},
  { open: true },
);

/** The Worker's answer, or undefined for anything else. */
export const parseAdminOverview = safely(read);
