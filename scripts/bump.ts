/**
 * Prepares a release: bumps the version in package.json and package-lock.json, and turns
 * the Unreleased notes in CHANGELOG.md into a section dated today.
 *
 *   npm run bump -- patch|minor|major
 */
import { writeFile } from 'node:fs/promises';
import { isRecord } from '../shared/check.ts';
import { applyRelease, nextVersion, type Bump } from './changelog.ts';
import { project, readJson, readText } from './project.ts';

const BUMPS: readonly Bump[] = ['patch', 'minor', 'major'];
const isBump = (v: unknown): v is Bump => BUMPS.some((option) => option === v);
const root = new URL('../', import.meta.url);
const bump = process.argv[2];
if (!isBump(bump)) throw new Error(`Usage: npm run bump -- ${BUMPS.join('|')}`);

const write = (file: string, text: string) => writeFile(new URL(file, root), text);
const writeJson = (file: string, data: unknown) =>
  write(file, `${JSON.stringify(data, null, 2)}\n`);

const version = nextVersion(project().version, bump);
const today = new Date().toISOString().slice(0, 10);

const changelog = applyRelease(readText('CHANGELOG.md'), version, today);

const pkg = readJson('package.json');
const lock = readJson('package-lock.json');
const rootPackage = isRecord(lock.packages) ? lock.packages[''] : undefined;
if (!isRecord(rootPackage)) throw new Error('package-lock.json: expected packages[""]');
lock.version = version;
rootPackage.version = version;
pkg.version = version;

await write('CHANGELOG.md', changelog);
await writeJson('package.json', pkg);
await writeJson('package-lock.json', lock);
console.log(`Version ${version}, dated ${today}. Commit it as "Release v${version}".`);
