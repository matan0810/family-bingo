/** The project's own files, for its scripts, its build and their tests: read and checked, never cast. */
import { readFileSync } from 'node:fs';
import { isRecord } from '../shared/check.ts';

type Json = Record<string, unknown>;

function objectIn(value: unknown, where: string): Json {
  if (!isRecord(value)) throw new Error(`${where}: expected an object`);
  return value;
}

function textIn(object: Json, key: string, where: string): string {
  const value = object[key];
  if (typeof value !== 'string' || !value) throw new Error(`${where}: expected "${key}"`);
  return value;
}

/** A file by its path from the top of the repository, as text or as the JSON object it holds. */
export const readText = (path: string): string =>
  readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');

export const readJson = (path: string): Json => objectIn(JSON.parse(readText(path)), path);

/** What `package.json` says of the project. */
export function project() {
  const where = 'package.json';
  const pkg = readJson(where);
  return {
    name: textIn(pkg, 'name', where),
    version: textIn(pkg, 'version', where),
    homepage: textIn(pkg, 'homepage', where),
    api: textIn(pkg, 'api', where),
  };
}

/** The releases from before the Deploy workflow made them, the oldest first. */
export function pastReleases(): { version: string; commit: string }[] {
  const where = 'scripts/release-history.json';
  const history: unknown = JSON.parse(readText(where));
  if (!Array.isArray(history)) throw new Error(`${where}: expected a list`);
  return history.map((item) => {
    const release = objectIn(item, where);
    return {
      version: textIn(release, 'version', where),
      commit: textIn(release, 'commit', where),
    };
  });
}
