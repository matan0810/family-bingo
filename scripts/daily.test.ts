import { afterEach, describe, expect, it, vi } from 'vitest';
import { env } from '../worker/test/client';
import { family } from '../worker/test/family';
import { GROUPS } from './usage';
import { recordFailure } from '../worker/src/failures';
import { FREE } from '../shared/free';
import { alertOf, NEW_FAILURES, since } from './failures';
import { crossed, dayOf, REFUSALS, untold } from './usage';
import { cloudflare, github, numbersOnly, type Told } from './watch';

const DAY = 24 * 60 * 60 * 1000;
const issue = (over: Partial<Told> = {}): Told => ({
  title: 'x',
  open: true,
  createdAt: 1000,
  closedAt: null,
  ...over,
});

afterEach(() => vi.unstubAllGlobals());

/** An alert is these words, numbers and nothing else: the repository is public. */
const WORDS =
  /^(?:Free plan: (?:the database|requests in a day|rows read in a day|rows written in a day) passed \d+%|Refusals for limits in a day passed 100|[\d,]+ requests were refused for passing a limit\.|[\d,]+ of [\d,]+\.|Server failures: [\d,]+|(?:Groups|Members) passed [\d,]+|[\d,]+ in all\.|Kinds: [\d,]+\. Times: [\d,]+\.\n\nMore is on the admin's page\. Close this issue once handled\.)$/;

describe('an alert', () => {
  it('holds fixed words and numbers alone', () => {
    const full = { requests: 1e6, rowsRead: 1e9, rowsWritten: 1e6 };
    const alerts = [
      ...crossed({ databaseBytes: 5e8, refusals: 2345, day: full }),
      ...crossed({ databaseBytes: 0, refusals: 0, groups: 1650, members: 7000 }),
      alertOf(3, 1200),
    ];
    expect(alerts.length).toBeGreaterThan(5);
    for (const alert of alerts) {
      expect(alert?.title).toMatch(WORDS);
      expect(alert?.body).toMatch(WORDS);
    }
  });

  it('refuses to be made with anything that is not a number', () => {
    const text: unknown = 'GET /me';
    // As a mistake past the types would.
    const hand = numbersOnly as (words: TemplateStringsArray, ...values: unknown[]) => string;
    expect(() => hand`Failed: ${text}`).toThrow();
    expect(() => numbersOnly`Failed: ${NaN}`).toThrow();
  });

  it('fails without naming an address, an account or a database', async () => {
    vi.stubGlobal('fetch', async () => new Response('secret words', { status: 403 }));
    await expect(cloudflare('site', 'account-id', 'token')).rejects.toThrow(
      /^Cloudflare answered 403$/,
    );
    await expect(github('me/site', 'token').told('usage')).rejects.toThrow(/^GitHub answered 403$/);
  });
});

it('an alert is told under its label, whether the label is new or not', async () => {
  const sent: [string, unknown][] = [];
  vi.stubGlobal('fetch', async (url: string, { body }: { body: string }) => {
    sent.push([url.slice(url.lastIndexOf('/')), JSON.parse(body)]);
    return new Response('{}', { status: url.endsWith('/labels') ? 422 : 201 });
  });
  await github('me/site', 'token').tell('usage', { title: 'a', body: 'b' });
  expect(sent).toEqual([
    ['/labels', { name: 'usage', color: 'B60205' }],
    ['/issues', { title: 'a', body: 'b', labels: ['usage'] }],
  ]);
});

describe('the free plan', () => {
  it('is told of at half and at four fifths, the highest line alone', () => {
    const at = (share: number) =>
      crossed({ databaseBytes: FREE.databaseBytes * share, refusals: 0 }).map((c) => c.title);
    expect(at(0.49)).toEqual([]);
    expect(at(0.5)).toEqual(['Free plan: the database passed 50%']);
    expect(at(0.95)).toEqual(['Free plan: the database passed 80%']);
  });

  it('is told of once: the database for good, a busy day again after a month', () => {
    const lines = crossed({
      databaseBytes: FREE.databaseBytes / 2,
      refusals: 0,
      day: { requests: FREE.requestsPerDay, rowsRead: 0, rowsWritten: 0 },
    });
    const told = lines.map(({ title }) => issue({ title, open: false, createdAt: 0 }));
    expect(untold(lines, [], 0)).toHaveLength(2);
    expect(untold(lines, told, 29 * DAY)).toEqual([]);
    expect(untold(lines, told, 31 * DAY).map((l) => l.title)).toEqual([
      'Free plan: requests in a day passed 80%',
    ]);
  });

  it('reads the day, an empty one too, and knows when it may not', () => {
    const answer = (sets: object) => ({ data: { viewer: { accounts: [sets] } } });
    expect(
      dayOf(
        answer({
          workersInvocationsAdaptive: [{ sum: { requests: 7 } }],
          d1AnalyticsAdaptiveGroups: [{ sum: { rowsRead: 8, rowsWritten: 9 } }],
        }),
      ),
    ).toEqual({ requests: 7, rowsRead: 8, rowsWritten: 9 });
    expect(dayOf(answer({}))).toEqual({ requests: 0, rowsRead: 0, rowsWritten: 0 });
    expect(dayOf({ data: null, errors: [{ message: 'no' }] })).toBeUndefined();
  });
});

it('refusals for limits are told of from a hundred in a day, and of yesterday alone', () => {
  const titles = (refusals: number) =>
    crossed({ databaseBytes: 0, refusals }).map((line) => line.title);
  expect(titles(99)).toEqual([]);
  expect(titles(100)).toEqual(['Refusals for limits in a day passed 100']);
  env.DB.raw.exec("INSERT INTO refusals VALUES ('2026-12-24', 5), ('2026-12-25', 7)");
  const on = (day: string) => ({ ...env.DB.raw.prepare(REFUSALS).get(Date.parse(day)) });
  expect(on('2026-12-26T06:00:00Z')).toEqual({ refusals: 7 });
  expect(on('2026-12-28T06:00:00Z')).toEqual({ refusals: 0 });
});

it('groups and members are told of at their own lines, the highest alone', async () => {
  const titles = (groups: number, members: number) =>
    crossed({ databaseBytes: 0, refusals: 0, groups, members }).map((line) => line.title);
  expect(titles(99, 999)).toEqual([]);
  expect(titles(100, 1000)).toEqual(['Groups passed 100', 'Members passed 1,000']);
  expect(titles(1799, 0)).toEqual(['Groups passed 1,700']);
  await family(2);
  expect({ ...env.DB.raw.prepare(GROUPS).get() }).toEqual({ groups: 1, members: 2 });
});

describe('failures of the server', () => {
  const fail = async (path: string, at: number) => {
    vi.useFakeTimers({ now: at, toFake: ['Date'] });
    await recordFailure(env.DB, path, 'TypeError');
    vi.useRealTimers();
  };
  const fresh = (told: Told[]) => {
    const [first, last] = since(told);
    return {
      ...env.DB.raw.prepare(NEW_FAILURES).get(first, last),
    };
  };

  it('are told once, and again when a new kind comes or a handled one returns', async () => {
    expect(fresh([])).toEqual({ kinds: 0, times: 0 });
    expect(alertOf(0, 0)).toBeUndefined();
    await fail('GET /me', 500);
    await fail('GET /me', 600);
    expect(fresh([])).toEqual({ kinds: 1, times: 2 });

    // Told of at 1000, and still open: the same one again is no news, another is.
    await fail('GET /me', 1500);
    expect(fresh([issue()])).toEqual({ kinds: 0, times: 0 });
    await fail('GET /admin', 1600);
    expect(fresh([issue()])).toEqual({ kinds: 1, times: 1 });

    // Handled at 2000: whatever failed until then is over, and what fails later is told.
    const handled = [
      issue({ createdAt: 1700, open: false, closedAt: 2000 }),
      issue({ open: false, closedAt: 1650 }),
    ];
    expect(fresh(handled)).toEqual({ kinds: 0, times: 0 });
    await fail('GET /me', 2500);
    expect(fresh(handled)).toEqual({ kinds: 1, times: 4 });
  });
});
