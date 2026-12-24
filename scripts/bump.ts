/**
 * Prepares a release: bumps the version in package.json, package-lock.json and js/config.js, and turns
 * the Unreleased notes in CHANGELOG.md into a section dated today.
 *
 *   npm run bump -- patch|minor|major
 */
import { readFile, writeFile } from 'node:fs/promises';
import { applyRelease, nextVersion, type Bump } from './changelog.ts';

const BUMPS: readonly Bump[] = ['patch', 'minor', 'major'];
const isBump = (v: unknown): v is Bump => BUMPS.some((option) => option === v);
const root = new URL('../', import.meta.url);
const bump = process.argv[2];
if (!isBump(bump)) throw new Error(`Usage: npm run bump -- ${BUMPS.join('|')}`);

type Json = Record<string, unknown>;
const isRecord = (v: unknown): v is Json =>
  typeof v === 'object' && v !== null && !Array.isArray(v);
const readJson = async (file: string): Promise<Json> => {
  const data: unknown = JSON.parse(await readFile(new URL(file, root), 'utf8'));
  if (!isRecord(data)) throw new Error(`${file}: expected an object`);
  return data;
};
const writeJson = (file: string, data: unknown) =>
  writeFile(new URL(file, root), `${JSON.stringify(data, null, 2)}\n`);

const pkg = await readJson('package.json');
if (typeof pkg.version !== 'string') throw new Error('package.json: expected a version');
const current = pkg.version;
const version = nextVersion(current, bump);
const today = new Date().toISOString().slice(0, 10);

const changelogUrl = new URL('CHANGELOG.md', root);
const changelog = applyRelease(await readFile(changelogUrl, 'utf8'), version, today);

const lock = await readJson('package-lock.json');
const rootPackage = isRecord(lock.packages) ? lock.packages[''] : undefined;
if (!isRecord(rootPackage)) throw new Error('package-lock.json: expected packages[""]');
lock.version = version;
rootPackage.version = version;
pkg.version = version;

// The app has no build step, so the version it shows is a constant of its own.
const configUrl = new URL('js/config.js', root);
const config = await readFile(configUrl, 'utf8');
const shown = `export const VERSION = "${current}";`;
if (!config.includes(shown)) throw new Error(`js/config.js: expected ${shown}`);

await writeFile(configUrl, config.replace(shown, `export const VERSION = "${version}";`));
await writeFile(changelogUrl, changelog);
await writeJson('package.json', pkg);
await writeJson('package-lock.json', lock);
console.log(`Version ${version}, dated ${today}. Commit it as "Release v${version}".`);
