import { bool, list, num, shape, str } from './check.ts';
import { ADMIN_ERRORS_MAX, readAdminError, type AdminError } from './errorReport.ts';
import { ID } from './ids.ts';
import { orNull, readMessage, type SiteMessage } from './site.ts';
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

export interface Health {
  /** What the server runs and since when; null for one that was not deployed. */
  version: string | null;
  deployedAt: number | null;
  /** The database's size; null where it is not told. */
  bytes: number | null;
  failures: Failure[];
}
/** The size of a database on Cloudflare's free plan (developers.cloudflare.com, D1 limits). */
export const FREE_DATABASE_BYTES = 500_000_000;

/** What the admin's page shows (`GET /admin`). */
export interface AdminOverview {
  totals: Totals;
  message: SiteMessage | null;
  health: Health;
  errors: AdminError[];
  uses: AdminUse[];
}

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

const count = num({ min: 0, max: Number.MAX_SAFE_INTEGER, int: true });
const read = shape<AdminOverview>(
  {
    totals: shape<Totals>(
      { games: count, playing: count, finished: count, accounts: count, active: count },
      {},
      { open: true },
    ),
    message: readMessage,
    health: shape<Health>(
      {
        version: orNull(str({ max: 20 })),
        deployedAt: orNull(count),
        bytes: orNull(count),
        failures: list(
          shape<Failure>(
            { where: str({ max: 100 }), kind: str({ max: 60 }), times: count, lastAt: count },
            {},
          ),
          { max: FAILURES_SHOWN },
        ),
      },
      {},
      { open: true },
    ),
    errors: list(readAdminError, { max: ADMIN_ERRORS_MAX }),
    uses: list(readAdminUse, { max: USES.length }),
  },
  {},
  { open: true },
);

/** The Worker's answer, or undefined for anything else. */
export function parseAdminOverview(value: unknown): AdminOverview | undefined {
  try {
    return read(value, '');
  } catch {
    return undefined;
  }
}
