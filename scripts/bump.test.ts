import { execFileSync } from 'node:child_process';
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { nextVersion } from './changelog';

let dir = '';
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'bump-'));
  for (const file of ['package.json', 'package-lock.json', 'js/config.js', 'scripts'])
    cpSync(file, join(dir, file), { recursive: true });
  writeFileSync(join(dir, 'CHANGELOG.md'), '## [Unreleased]\n\n- Something.\n');
});
afterEach(() => rmSync(dir, { recursive: true, force: true }));

it('raises the version in every file that holds it', () => {
  const read = (file: string) => readFileSync(join(dir, file), 'utf8');
  const next = nextVersion(JSON.parse(read('package.json')).version, 'minor');
  execFileSync(process.execPath, [join(dir, 'scripts/bump.ts'), 'minor']);
  expect(JSON.parse(read('package.json')).version).toBe(next);
  expect(JSON.parse(read('package-lock.json')).packages[''].version).toBe(next);
  expect(read('js/config.js')).toContain(`export const VERSION = "${next}";`);
  expect(read('CHANGELOG.md')).toContain(`## [${next}]`);
});
