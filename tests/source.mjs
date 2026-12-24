// Values the tests read from the app itself (Node only), so they are never copied into the tests.
import { readFileSync } from 'node:fs';
import { EMOJIS as LOOKS } from '../shared/game/config.ts';

export { SIZES, STATUSES } from '../shared/game/config.ts';

const read = (file) => readFileSync(new URL(`../${file}`, import.meta.url), 'utf8');
export const EMOJIS = LOOKS.map(([emoji]) => emoji);
export const BRAND = JSON.parse(read('brand.json'));
export const { version: VERSION, homepage: HOMEPAGE, api: API } = JSON.parse(read('package.json'));
