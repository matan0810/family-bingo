import { list, shape } from './check.ts';
import { ADMIN_ERRORS_MAX, readAdminError, type AdminError } from './errorReport.ts';
import { readAdminUse, USES, type AdminUse } from './usage.ts';

/** What the admin's page shows (`GET /admin`). */
export interface AdminOverview {
  errors: AdminError[];
  uses: AdminUse[];
}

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
