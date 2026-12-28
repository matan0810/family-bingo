import { pathToFileURL } from 'node:url';
import { FREE } from '../shared/free.ts';
import { LIMITS } from '../shared/limits.ts';
import { isJson, numberAt, numbersOnly, setUp, type Alert, type Told } from './watch.ts';

/**
 * How close is the site to what is free, and was it asked for more than it allows? Run by
 * .github/workflows/daily.yml: each line crossed (the template's SERVER.md, "Watching usage") opens one issue,
 * which GitHub tells the owner of on the phone. The day's numbers are of the
 * whole Cloudflare account, since that is what the free plan counts.
 *
 *   CLOUDFLARE_API_TOKEN=… CLOUDFLARE_ACCOUNT_ID=… node scripts/usage.ts <database>
 */
export interface Usage {
  databaseBytes: number;
  /** Requests refused yesterday (UTC) for passing a limit of ours: many may be abuse. */
  refusals: number;
  groups?: number;
  members?: number;
  /** Yesterday (UTC); undefined where the token may not read it. */
  day?: { requests: number; rowsRead: number; rowsWritten: number } | undefined;
}

export interface Crossed extends Alert {
  /** A database that fills is told once for good; a busy day again when it comes back after a month. */
  once: boolean;
}

const PERCENTS = [50, 80];
const REFUSALS_LINE = 100;
const LABEL = 'usage';

/** The sum of the day before ?1, a time in milliseconds. */
export const REFUSALS = `
  SELECT coalesce(sum(count), 0) AS refusals FROM refusals
  WHERE day = date(?1 / 1000, 'unixepoch', '-1 day')`;

/** The groups' own lines, on the way to the most there may be (shared/limits.ts). */
const GROUP_LINES = [100, 250, 500, 1000, 1500, 1600, 1700, 1800, 1900, LIMITS.groupsTotal];
const MEMBER_LINES = [1000, 5000, 10000];

/** How many groups there are, and nicknames in them. */
export const GROUPS = `
  SELECT (SELECT COUNT(*) FROM groups) AS groups, (SELECT COUNT(*) FROM members) AS members`;

function groupLines({ groups = 0, members = 0 }: Usage): Crossed[] {
  const at = (lines: number[], count: number) => lines.filter((line) => count >= line).at(-1);
  const [ofGroups, ofMembers] = [at(GROUP_LINES, groups), at(MEMBER_LINES, members)];
  return [
    ...(ofGroups
      ? [
          {
            title: numbersOnly`Groups passed ${ofGroups}`,
            body: numbersOnly`${groups} of ${LIMITS.groupsTotal}.`,
            once: true,
          },
        ]
      : []),
    ...(ofMembers
      ? [
          {
            title: numbersOnly`Members passed ${ofMembers}`,
            body: numbersOnly`${members} in all.`,
            once: true,
          },
        ]
      : []),
  ];
}

/** Every line crossed now, the highest of each measure alone. */
export function crossed(usage: Usage): Crossed[] {
  const { databaseBytes, refusals, day } = usage;
  const line = (used: number, free: number) =>
    PERCENTS.filter((percent) => used * 100 >= free * percent).at(-1);
  const measure = (
    used: number,
    free: number,
    once: boolean,
    title: (percent: number) => string,
  ): Crossed[] => {
    const percent = line(used, free);
    if (percent === undefined) return [];
    return [{ title: title(percent), body: numbersOnly`${used} of ${free}.`, once }];
  };
  return [
    ...groupLines(usage),
    ...measure(
      databaseBytes,
      FREE.databaseBytes,
      true,
      (n) => numbersOnly`Free plan: the database passed ${n}%`,
    ),
    ...(refusals >= REFUSALS_LINE
      ? [
          {
            title: numbersOnly`Refusals for limits in a day passed ${REFUSALS_LINE}`,
            body: numbersOnly`${refusals} requests were refused for passing a limit.`,
            once: false,
          },
        ]
      : []),
    ...(day
      ? [
          ...measure(
            day.requests,
            FREE.requestsPerDay,
            false,
            (n) => numbersOnly`Free plan: requests in a day passed ${n}%`,
          ),
          ...measure(
            day.rowsRead,
            FREE.rowsReadPerDay,
            false,
            (n) => numbersOnly`Free plan: rows read in a day passed ${n}%`,
          ),
          ...measure(
            day.rowsWritten,
            FREE.rowsWrittenPerDay,
            false,
            (n) => numbersOnly`Free plan: rows written in a day passed ${n}%`,
          ),
        ]
      : []),
  ];
}

const MONTH_MS = 30 * 24 * 60 * 60 * 1000;

/** The lines the owner was not told of yet. */
export const untold = (lines: Crossed[], told: Told[], now: number): Crossed[] =>
  lines.filter(
    (line) =>
      !told.some(
        (issue) =>
          issue.title === line.title &&
          (line.once || issue.open || now - issue.createdAt < MONTH_MS),
      ),
  );

const DAY_QUERY = `query ($account: string!, $day: Date!, $start: Time!, $end: Time!) {
  viewer { accounts(filter: { accountTag: $account }) {
    workersInvocationsAdaptive(limit: 1, filter: { datetime_geq: $start, datetime_lt: $end }) {
      sum { requests }
    }
    d1AnalyticsAdaptiveGroups(limit: 1, filter: { date_geq: $day, date_leq: $day }) {
      sum { rowsRead rowsWritten }
    }
  } }
}`;

/** Yesterday, out of the answer; undefined when the token may not ask. */
export function dayOf(answer: unknown): Usage['day'] {
  if (!isJson(answer) || !isJson(answer.data)) return undefined;
  // A day with nothing in it has no row.
  const sum = (set: string, key: string) =>
    numberAt(answer, 'data', 'viewer', 'accounts', set, 'sum', key) ?? 0;
  return {
    requests: sum('workersInvocationsAdaptive', 'requests'),
    rowsRead: sum('d1AnalyticsAdaptiveGroups', 'rowsRead'),
    rowsWritten: sum('d1AnalyticsAdaptiveGroups', 'rowsWritten'),
  };
}

async function main() {
  const tools = await setUp();
  if (!tools) return;
  const { account, cloud, issues } = tools;
  const dateOf = (at: number) => new Date(at).toISOString().slice(0, 10);
  const day = dateOf(Date.now() - 24 * 60 * 60 * 1000);
  const variables = {
    account,
    day,
    start: `${day}T00:00:00Z`,
    end: `${dateOf(Date.now())}T00:00:00Z`,
  };
  const refusals = numberAt(await cloud.row(REFUSALS, [Date.now()]), 'refusals');
  if (refusals === undefined) throw new Error('No numbers in the answer');
  const counts = await cloud.row(GROUPS, []);
  const usage: Usage = {
    refusals,
    groups: numberAt(counts, 'groups') ?? 0,
    members: numberAt(counts, 'members') ?? 0,
    databaseBytes: await cloud.databaseBytes(),
    day: await cloud
      .analytics(DAY_QUERY, variables)
      .then(dayOf)
      .catch(() => undefined),
  };
  console.log(JSON.stringify(usage));
  if (!usage.day)
    console.log('::warning::No daily numbers: the token lacks "Account Analytics: Read".');
  const lines = crossed(usage);
  if (!lines.length || !issues) return;
  for (const line of untold(lines, await issues.told(LABEL), Date.now()))
    await issues.tell(LABEL, line);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main();
