/**
 * After a deploy: the site's address serves the very page that was built, and the server lets that
 * address in. Waits up to ten minutes, since both take a while to spread.
 *
 *   node scripts/check-live.ts <SHA-256 of the built index.html>
 */
import { createHash } from 'node:crypto';
import { pathToFileURL } from 'node:url';
import { project } from './project.ts';

const WAIT_MS = 10 * 60_000;
const BETWEEN_MS = 5000;

/** What is not right yet, or undefined when all is. */
export async function trouble(
  facts: { homepage: string; api: string },
  built: string,
): Promise<string | undefined> {
  const site = facts.homepage.replace(/\/$/, '');
  const get = (url: string, headers: Record<string, string> = {}) =>
    fetch(url, { headers, cache: 'no-store', signal: AbortSignal.timeout(15_000) });
  // A new address for each build, so that no copy kept on the way answers.
  const page = await get(`${site}/?build=${built.slice(0, 12)}`);
  const served = createHash('sha256').update(await page.text());
  if (served.digest('hex') !== built) return `${site} does not serve this build (${page.status})`;
  const { api } = facts;
  if (api) {
    const { origin } = new URL(site);
    const health = await get(`${api}/health`, { Origin: origin });
    if (!health.ok || health.headers.get('access-control-allow-origin') !== origin)
      return `${api} does not answer ${origin} (${health.status})`;
  }
  return undefined;
}

async function main() {
  const built = process.argv[2] ?? '';
  if (!/^[0-9a-f]{64}$/.test(built)) throw new Error('Usage: check-live.ts <SHA-256 of the page>');
  const facts = project();
  const until = Date.now() + WAIT_MS;
  for (;;) {
    const wrong = await trouble(facts, built).catch((error: unknown) => String(error));
    if (!wrong) break;
    console.log(wrong);
    if (Date.now() > until) throw new Error(wrong);
    await new Promise((done) => setTimeout(done, BETWEEN_MS));
  }
  console.log(`${facts.homepage} is live.`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main();
