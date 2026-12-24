/**
 * Puts what the site serves, and nothing else, in dist/: the app has no build step of its own,
 * and the tests, documents and rules do not belong on the site.
 *
 *   npm run build
 */
import { cp, mkdir, rm } from 'node:fs/promises';

const FILES = ['index.html', 'style.css', 'sw.js', 'manifest.webmanifest', 'js', 'icons'];

const root = new URL('../', import.meta.url);
const dist = new URL('dist/', root);
await rm(dist, { recursive: true, force: true });
await mkdir(dist);
for (const file of FILES) await cp(new URL(file, root), new URL(file, dist), { recursive: true });
console.log(`dist/: ${FILES.join(', ')}`);
