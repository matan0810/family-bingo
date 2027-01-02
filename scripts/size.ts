import { readFileSync, readdirSync } from 'node:fs';
import { gzipSync } from 'node:zlib';

// The size budget of the built site (`npm run size`, after a build; CI runs it): what a first
// visit downloads, gzipped, and all of the site's code. A change that passes a limit makes the
// site slower for everyone, so raising one is a decision, said in the commit. A new project
// sets its own: what it measures once its first screens stand, and a tenth more. KB of 1,000
// bytes, as Vite prints them. The code that comes after the first screen makes nobody wait, and packs
// a little worse in files of its own, so all of it has more room.
const LIMITS = { firstJs: 120, firstCss: 12, firstFont: 0, allJs: 165 };

const dist = new URL('../dist/', import.meta.url);
const page = readFileSync(new URL('index.html', dist), 'utf8');
// Each file once, though the page may name it twice (to ask for it early, and to run it).
const first = [
  ...new Set(
    [
      ...page.matchAll(
        /<(?:link(?! rel="late")|script)[^>]*(?:src|href)="[^"]*\/assets\/([^"]+)"/g,
      ),
    ].map(([, file = '']) => file),
  ),
];
const all = readdirSync(new URL('assets/', dist));
const total = (files: string[], kind: string) =>
  files
    .filter((file) => file.endsWith(kind))
    .map((file) => gzipSync(readFileSync(new URL(`assets/${file}`, dist))).length / 1000)
    .reduce((sum, size) => sum + size, 0);

const sizes: Record<keyof typeof LIMITS, number> = {
  firstJs: total(first, '.js'),
  firstCss: total(first, '.css'),
  firstFont: total(first, '.woff2'),
  allJs: total(all, '.js'),
};
// No script found means the page is read wrong, not that it is light.
let over = !sizes.firstJs;
for (const [name, limit] of Object.entries(LIMITS)) {
  const size = sizes[name as keyof typeof LIMITS];
  if (size > limit) over = true;
  console.log(`${name.padEnd(9)} ${size.toFixed(1).padStart(6)} KB of ${limit}`);
}
if (over) {
  console.error('The built site is over its size budget (scripts/size.ts).');
  process.exit(1);
}
