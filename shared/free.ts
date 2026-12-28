/**
 * What Cloudflare's free plan gives (read in its documentation on 2026-12-26): the size is of one
 * database, and the day's numbers are of the whole account.
 */
export const FREE = {
  databaseBytes: 500_000_000,
  requestsPerDay: 100_000,
  rowsReadPerDay: 5_000_000,
  rowsWrittenPerDay: 100_000,
} as const;
