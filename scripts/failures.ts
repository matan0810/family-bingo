import { pathToFileURL } from 'node:url';
import { numberAt, numbersOnly, setUp, type Alert, type Told } from './watch.ts';

/**
 * Tells the owner that the server failed, since nobody opens the admin's page to look. Run by
 * .github/workflows/daily.yml: one issue for what was not told of before. It says how many and
 * no more; what failed is on the admin's page.
 *
 *   CLOUDFLARE_API_TOKEN=… CLOUDFLARE_ACCOUNT_ID=… node scripts/failures.ts <database>
 */
const LABEL = 'failures';

/** Counts alone leave the database: neither where nor what. */
export const NEW_FAILURES = `
  SELECT count(*) AS kinds, coalesce(sum(times), 0) AS times FROM failures
  WHERE first_at > ?1 OR last_at > ?2`;

/**
 * What is new: a kind of failure first seen since the last issue, or, once that issue was closed
 * as handled, any that came back since.
 */
export function since(told: Told[]): [firstAt: number, lastAt: number] {
  const last = [...told].sort((a, b) => b.createdAt - a.createdAt)[0];
  if (!last) return [0, 0];
  const handled = told.some((issue) => issue.open) ? null : last.closedAt;
  return [last.createdAt, handled ?? Number.MAX_SAFE_INTEGER];
}

export function alertOf(kinds: number, times: number): Alert | undefined {
  if (kinds === 0) return undefined;
  return {
    title: numbersOnly`Server failures: ${kinds}`,
    body: numbersOnly`Kinds: ${kinds}. Times: ${times}.

More is on the admin's page. Close this issue once handled.`,
  };
}

async function main() {
  const tools = await setUp();
  if (!tools) return;
  const { cloud, issues } = tools;
  const row = await cloud.row(NEW_FAILURES, since(issues ? await issues.told(LABEL) : []));
  const [kinds, times] = [numberAt(row, 'kinds'), numberAt(row, 'times')];
  if (kinds === undefined || times === undefined) throw new Error('No numbers in the answer');
  console.log(JSON.stringify({ kinds, times }));
  const alert = alertOf(kinds, times);
  if (alert && issues) await issues.tell(LABEL, alert);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main();
