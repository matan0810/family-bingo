import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

// Is the site up? Run by .github/workflows/uptime.yml once a week. Down on every try, an issue
// is opened, which GitHub tells the owner of on the phone; up again, the issue is closed. One
// outage is one issue.

const LABEL = 'site-down';
const TRIES = 4;
const BETWEEN_MS = 45_000;

/** What is wrong with an answer, or undefined when it is as it should be. */
export type Check = (status: number, body: string) => string | undefined;

export const pageCheck: Check = (status, body) =>
  status !== 200
    ? `answered ${status}`
    : body.includes('<div id="root">')
      ? undefined
      : 'answered with another page';

/** The server is up only when its database is too (worker/src/health.ts). */
export const healthCheck: Check = (status, body) =>
  status === 200 && body.includes('"ok":true') ? undefined : `answered ${status}`;

/** What to do with the outage's issue: open one, close the open one, or nothing. */
export const nextStep = (down: boolean, open: boolean): 'open' | 'close' | 'none' =>
  down === open ? 'none' : down ? 'open' : 'close';

export interface Target {
  name: 'The site' | 'The server';
  url: string;
  check: Check;
}

/** What to ask for: nothing before the first release, when there is no site yet. */
export function targets(pkg: { version: string; homepage: string; api: string }): Target[] {
  if (pkg.version === '0.0.0') return [];
  return [
    { name: 'The site', url: `${pkg.homepage.replace(/\/$/, '')}/`, check: pageCheck },
    { name: 'The server', url: `${pkg.api}/health`, check: healthCheck },
  ];
}

/** What did not answer as it should, and with what status: 0 for no answer at all. */
interface Problem {
  name: Target['name'];
  status: number;
}

/** The issue is public: which of the two, and numbers. No address, and no words of an answer. */
export const issueBody = (problems: Problem[]): string =>
  `${problems.map(({ name, status }) => `- ${name}: ${status}`).join('\n')}

0 is no answer, and 200 an answer that is not the right one. Checked ${TRIES} times over a few
minutes. What to do: \`CLAUDE.md\`, section 10. This issue closes itself once everything answers again.`;

async function problemOf({ name, url, check }: Target): Promise<Problem[]> {
  try {
    const answer = await fetch(url, { signal: AbortSignal.timeout(15_000), cache: 'no-store' });
    const wrong = check(answer.status, await answer.text());
    return wrong ? [{ name, status: answer.status }] : [];
  } catch {
    return [{ name, status: 0 }];
  }
}

async function main() {
  const all = targets(
    JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')),
  );
  if (!all.length) return console.log('Not released yet: nothing to check.');
  let problems: Problem[] = [];
  for (let i = 0; i < TRIES; i++) {
    if (i) await new Promise((done) => setTimeout(done, BETWEEN_MS));
    problems = (await Promise.all(all.map(problemOf))).flat();
    if (!problems.length) break;
    console.log(`try ${i + 1}`, JSON.stringify(problems));
  }
  console.log(problems.length ? 'Down.' : 'Up.');
  if (!process.env.GH_TOKEN) return;

  const gh = (...args: string[]) => execFileSync('gh', args, { encoding: 'utf8' }).trim();
  const number = gh(
    ...['issue', 'list', '--label', LABEL, '--state', 'open', '--limit', '1'],
    ...['--json', 'number', '--jq', '.[0].number // empty'],
  );
  const step = nextStep(problems.length > 0, number !== '');
  if (step === 'open') {
    gh('label', 'create', LABEL, '--force', '--color', 'B60205', '--description', 'Not answering');
    gh(
      'issue',
      'create',
      '--title',
      'The site is down',
      '--label',
      LABEL,
      '--body',
      issueBody(problems),
    );
  } else if (step === 'close') {
    gh('issue', 'close', number, '--comment', 'Everything answers again.');
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main();
