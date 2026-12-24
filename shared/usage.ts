import { list, num, shape, type Read, DataError } from './check.ts';

/**
 * What the site counts of its use: how many devices opened it on a day, and what they did. A
 * device tells each thing once a day and nothing that says which device it is, so the server
 * holds sums alone. The same checks run on both ends.
 */

/**
 * Everything counted: a visit, and a visit signed in. A project adds its own few things here,
 * each answering a question the owner has; the privacy page names them.
 */
export const USES = ['visit', 'account'] as const;
export type Use = (typeof USES)[number];
export const isUse = (value: unknown): value is Use => USES.some((use) => use === value);

/** The day a use belongs to, the same on the device and on the server. */
export const dayOfUse = (now: number): string => new Date(now).toISOString().slice(0, 10);

export const USE_BODY_MAX = 1024;
/**
 * Calls from one internet address an hour (a campus may share one), and from everyone a day,
 * which keeps the free plan's daily writes for what matters (SECURITY.md).
 */
export const USES_PER_HOUR = 300;
export const USES_PER_DAY = 10_000;
/** A day's sums are kept this long, so a season can be set beside last year's. */
export const USE_KEEP_DAYS = 400;

const use: Read<Use> = (value, path) => {
  if (!isUse(value)) throw new DataError(path, 'not a use');
  return value;
};
const read = shape<{ uses: Use[] }>({ uses: list(use, { max: USES.length }) }, {});

/** The things a request body counts, each once, or undefined for anything else. */
export function parseUses(value: unknown): Use[] | undefined {
  try {
    const uses = [...new Set(read(value, '').uses)];
    return uses.length ? uses : undefined;
  } catch {
    return undefined;
  }
}

/** A thing's sums on the admin's page: devices, each once a day, over the last days. */
export interface AdminUse {
  event: Use;
  week: number;
  month: number;
}
export const WEEK_DAYS = 7;
export const MONTH_DAYS = 30;

const whole = num({ min: 0, max: Number.MAX_SAFE_INTEGER, int: true });
export const readAdminUse: Read<AdminUse> = shape<AdminUse>(
  { event: use, week: whole, month: whole },
  {},
);
