import { bool, list, num, shape, str } from './check.ts';
import { ADMIN_ERRORS_MAX, readAdminError, type AdminError } from './errorReport.ts';
import { ID } from './ids.ts';
import { readAdminUse, USES, type AdminUse } from './usage.ts';

/** What the admin's page shows (`GET /admin`). */
export interface AdminOverview {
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

const read = shape<AdminOverview>(
  {
    errors: list(readAdminError, { max: ADMIN_ERRORS_MAX }),
    uses: list(readAdminUse, { max: USES.length }),
  },
  {},
);

/** The Worker's answer, or undefined for anything else. */
export function parseAdminOverview(value: unknown): AdminOverview | undefined {
  try {
    return read(value, '');
  } catch {
    return undefined;
  }
}
