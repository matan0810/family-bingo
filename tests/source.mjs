// Values the tests read from the app itself (Node only), so they are never copied into the tests.
import { readFileSync } from 'node:fs';
import { EMOJIS as LOOKS } from '../shared/game/config.ts';

export { SIZES, STATUSES } from '../shared/game/config.ts';
export { LEGACY } from '../src/config.ts';

const read = (file) => readFileSync(new URL(`../${file}`, import.meta.url), 'utf8');
export const RULES = read('firestore.rules');
export const EMOJIS = LOOKS.map(([emoji]) => emoji);
export const BRAND = JSON.parse(read('brand.json'));
export const { version: VERSION, homepage: HOMEPAGE, api: API } = JSON.parse(read('package.json'));

const found = (pattern) => {
  const match = RULES.match(pattern);
  if (!match) throw new Error(`firestore.rules has nothing like ${pattern}`);
  return match[1];
};
// the code that works before a founder sets one (the placeholder in the repo's rules)
export const FALLBACK_CODE = found(/data\.code : '([^']+)'/);
export const RULES_EMOJIS = [...found(/d\(\)\.e in \[([^\]]+)\]/).matchAll(/'([^']+)'/g)].map(
  (m) => m[1],
);
// limits the rules enforce
const limit = (pattern) => +found(pattern);
export const MAX = {
  title: limit(/d\(\)\.title\.size\(\) <= (\d+)/),
  players: limit(/d\(\)\.players\.size\(\) <= (\d+)/),
  text: limit(/t\.size\(\) <= (\d+)/),
  marks: limit(/marked\.size\(\) <= (\d+)/),
  stars: limit(/stars in \[[\d, ]*?(\d+)\]/),
};
export const CODE_MIN = limit(/code\.size\(\) >= (\d+)/);
