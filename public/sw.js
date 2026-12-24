// Service worker: keeps a copy of the site on the device, so the game opens with no reception
// and can be installed. The game's data is not its business: the site keeps it (src/server/group.ts).
//
// - The page is taken from the network when it answers within 2.5 seconds, so a release shows on
//   the next visit; otherwise the saved copy is used.
// - Files in assets/ carry a hash of their content in the name and never change, so the saved
//   copy is always right.
// - A page is saved only if it really is the site (it has the app's root element and script), so
//   an error page from the host never replaces it.

const CACHE = 'family-bingo-v1';
// The caches of versions before 0.3.0. All the owner's sites share one origin, and so its caches:
// only ours are ever read or deleted.
const isOurs = (name) => name.startsWith('family-bingo-') || name.startsWith('bingo-');
const SCOPE = new URL(self.registration.scope).pathname; // /family-bingo/
const PAGE = SCOPE;
const EXTRAS = [
  'theme-init.js',
  'manifest.webmanifest',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/icon-maskable-512.png',
  'icons/apple-touch-icon.png',
].map((file) => SCOPE + file);
const PAGE_WAIT_MS = 2500;
// Servers mark files as varying by headers such as Origin or Accept-Encoding, which differ
// between how a file was saved and how the page asks for it (a module script sends an Origin).
const MATCH = { ignoreVary: true };

const savedCopy = async (request) => (await caches.open(CACHE)).match(request, MATCH);

function assetsOf(html) {
  const pattern = new RegExp(`(?:src|href)="(${SCOPE}assets/[^"]+)"`, 'g');
  return [...html.matchAll(pattern)].map((m) => m[1]);
}

// The fonts a stylesheet points at, so the saved copy keeps its look offline.
function fontsNamedIn(css) {
  const pattern = new RegExp(`${SCOPE}assets/[\\w.-]+\\.woff2`, 'g');
  return [...new Set(css.match(pattern))];
}

const isSitePage = (html) => html.includes('<div id="root">') && assetsOf(html).length > 0;

// Saves a fresh page with everything it needs, and drops assets no page uses any more.
async function savePage(response, html) {
  const cache = await caches.open(CACHE);
  // A saved asset never changes, so only the ones not here yet are fetched.
  const saveMissing = async (files) => {
    const have = await Promise.all(files.map((file) => cache.match(file, MATCH)));
    await cache.addAll(files.filter((_, i) => !have[i]));
  };
  const assets = [...new Set(assetsOf(html))];
  await Promise.all([cache.addAll(EXTRAS), saveMissing(assets)]);
  for (const sheet of assets.filter((a) => a.endsWith('.css'))) {
    const saved = await cache.match(sheet, MATCH);
    const fonts = saved ? fontsNamedIn(await saved.text()) : [];
    await saveMissing(fonts);
    assets.push(...fonts);
  }
  await cache.put(PAGE, response);
  for (const request of await cache.keys()) {
    const path = new URL(request.url).pathname;
    if (path.startsWith(`${SCOPE}assets/`) && !assets.includes(path)) await cache.delete(request);
  }
}

function fetchPage() {
  const network = fetch(PAGE, { cache: 'no-store' });
  const saved = network.then(async (response) => {
    const html = response.ok ? await response.clone().text() : '';
    if (!isSitePage(html)) throw new Error('not the site page');
    await savePage(response.clone(), html);
    return response;
  });
  return { network, saved };
}

// The fresh page if it comes in time, the saved one otherwise.
async function page() {
  const { network, saved: fresh } = fetchPage();
  const saved = await savedCopy(PAGE);
  if (!saved) return fresh.catch(() => network);
  const late = new Promise((resolve) => setTimeout(() => resolve(saved), PAGE_WAIT_MS));
  return Promise.race([fresh.catch(() => saved), late]);
}

self.addEventListener('install', (event) => {
  event.waitUntil(fetchPage().saved.then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((names) => names.filter((name) => isOurs(name) && name !== CACHE))
      .then((old) => Promise.all(old.map((name) => caches.delete(name))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin) return;
  if (url.pathname === PAGE || url.pathname === `${PAGE}index.html`) event.respondWith(page());
  else if (url.pathname.startsWith(`${SCOPE}assets/`) || EXTRAS.includes(url.pathname))
    event.respondWith(savedCopy(request).then((saved) => saved ?? fetch(request)));
});
