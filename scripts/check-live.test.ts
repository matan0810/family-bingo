import { createHash } from 'node:crypto';
import { afterEach, expect, it, vi } from 'vitest';
import { trouble } from './check-live';

const PAGE = '<title>new</title>';
const BUILT = createHash('sha256').update(PAGE).digest('hex');
const PAGES = 'https://someone.github.io/site';

/** The site serves `page`, and the server answers whoever `allows` names. */
function serve(page: string, allows = 'https://someone.github.io') {
  vi.stubGlobal('fetch', async (url: string) =>
    url.endsWith('/health')
      ? new Response('{}', { headers: { 'Access-Control-Allow-Origin': allows } })
      : new Response(page),
  );
}
afterEach(() => vi.unstubAllGlobals());

it('waits until the page that was built is the one served', async () => {
  const site = { homepage: PAGES, api: 'https://api.example' };
  serve('<title>old</title>');
  expect(await trouble(site, BUILT)).toContain('does not serve this build');
  serve(PAGE);
  expect(await trouble(site, BUILT)).toBeUndefined();
});

it('waits until the server lets the site in', async () => {
  const site = { homepage: PAGES, api: 'https://api.example' };
  serve(PAGE, 'https://other.example');
  expect(await trouble(site, BUILT)).toContain('does not answer');
  serve(PAGE);
  expect(await trouble(site, BUILT)).toBeUndefined();
});
