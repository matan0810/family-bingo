/**
 * What the scheduled checks share (usage.ts, failures.ts): asking Cloudflare, and telling the
 * owner through an issue. The repository is public, and so are its issues and its workflow logs,
 * so what is told holds fixed words and numbers alone: no address, no id and no text of an
 * error. An issue is made only by `numbersOnly`, which refuses anything else.
 */
type Json = Record<string, unknown>;

export const isJson = (value: unknown): value is Json =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
const items = (value: unknown): Json[] => (Array.isArray(value) ? value.filter(isJson) : []);

const CLOUDFLARE = 'https://api.cloudflare.com/client/v4';

/** Fails by naming who answered and with what number, never the address asked. */
async function ask(who: string, url: string, token: string, body?: unknown): Promise<unknown> {
  const response = await fetch(url, {
    method: body === undefined ? 'GET' : 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    signal: AbortSignal.timeout(20_000),
  });
  if (!response.ok) throw new Error(`${who} answered ${response.status}`);
  return response.json();
}

const STRANGE = 'Cloudflare answered in a shape this script does not know';

export interface Cloudflare {
  /** The first row of one read of the site's database. */
  row: (sql: string, params?: number[]) => Promise<Json>;
  databaseBytes: () => Promise<number>;
  analytics: (query: string, variables: object) => Promise<unknown>;
}

/** The database is found by its name, as the deploy does. */
export async function cloudflare(name: string, account: string, token: string) {
  const databases = `${CLOUDFLARE}/accounts/${account}/d1/database`;
  const get = (url: string, body?: unknown) => ask('Cloudflare', url, token, body);
  const list = await get(`${databases}?name=${encodeURIComponent(name)}`);
  const id = items(isJson(list) ? list.result : null).find((d) => d.name === name)?.uuid;
  if (typeof id !== 'string') throw new Error('The database was not found');
  return {
    row: async (sql, params = []) => {
      const answer = await get(`${databases}/${id}/query`, { sql, params });
      const [first] = items(isJson(answer) ? answer.result : null);
      const [row] = items(first?.results);
      if (!row) throw new Error(STRANGE);
      return row;
    },
    databaseBytes: async () => {
      const size = numberAt(await get(`${databases}/${id}`), 'result', 'file_size');
      if (size === undefined) throw new Error(STRANGE);
      return size;
    },
    analytics: (query, variables) => get(`${CLOUDFLARE}/graphql`, { query, variables }),
  } satisfies Cloudflare;
}

/** A number at a path of keys, where a list means its first item. */
export function numberAt(value: unknown, ...path: string[]): number | undefined {
  let at: unknown = value;
  for (const key of path) {
    if (Array.isArray(at)) at = at[0];
    at = isJson(at) ? at[key] : undefined;
  }
  return typeof at === 'number' && Number.isFinite(at) ? at : undefined;
}

/** An issue as the checks read it back: which one, and when, never its words. */
export interface Told {
  title: string;
  open: boolean;
  createdAt: number;
  closedAt: number | null;
}

/** Words of this repository's own, with numbers put in them: nothing else can be handed in. */
export function numbersOnly(words: TemplateStringsArray, ...values: number[]): string {
  if (!values.every((n) => typeof n === 'number' && Number.isFinite(n)))
    throw new Error('Only numbers may be told');
  return String.raw({ raw: words }, ...values.map((n) => n.toLocaleString('en')));
}

export interface Alert {
  title: string;
  body: string;
}

export function github(repo: string, token: string) {
  const repository = `https://api.github.com/repos/${repo}`;
  const issues = `${repository}/issues`;
  return {
    /** The issues opened so far under a label, the newest first. */
    told: async (label: string): Promise<Told[]> =>
      items(await ask('GitHub', `${issues}?labels=${label}&state=all&per_page=100`, token)).map(
        (issue) => ({
          title: String(issue.title),
          open: issue.state === 'open',
          createdAt: Date.parse(String(issue.created_at)),
          closedAt: issue.closed_at ? Date.parse(String(issue.closed_at)) : null,
        }),
      ),
    tell: async (label: string, { title, body }: Alert): Promise<void> => {
      // An issue is found again by its label, so the label is there first; it often is already.
      await ask('GitHub', `${repository}/labels`, token, {
        name: label,
        color: 'B60205',
      }).catch(() => undefined);
      await ask('GitHub', issues, token, { title, body, labels: [label] });
    },
  };
}

/** What the workflow hands over; undefined until the Cloudflare secrets are set. */
export async function setUp() {
  const { CLOUDFLARE_API_TOKEN, CLOUDFLARE_ACCOUNT_ID, GH_TOKEN, GH_REPO } = process.env;
  const [name] = process.argv.slice(2);
  if (!name) throw new Error('Name the database');
  if (!CLOUDFLARE_API_TOKEN || !CLOUDFLARE_ACCOUNT_ID) {
    console.log('::notice::Cloudflare secrets are not set; nothing to measure.');
    return undefined;
  }
  return {
    account: CLOUDFLARE_ACCOUNT_ID,
    cloud: await cloudflare(name, CLOUDFLARE_ACCOUNT_ID, CLOUDFLARE_API_TOKEN),
    // Run by hand with no token, a check prints its numbers and tells nobody.
    issues: GH_TOKEN && GH_REPO ? github(GH_REPO, GH_TOKEN) : undefined,
  };
}
