/**
 * Brings the first game, kept in Firebase, into the group its owner opened for it on the server.
 *
 *   FIREBASE_SERVICE_ACCOUNT=… CLOUDFLARE_API_TOKEN=… CLOUDFLARE_ACCOUNT_ID=… node scripts/import/run.ts
 *
 * Used by the Import from Firebase workflow, once. Firebase is only read. The repository's logs
 * are public: this prints counts, never a name, a prediction, or a tool's own words.
 */
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { isRecord } from '../../shared/check.ts';
import { LEGACY } from '../../src/config.ts';
import { convert, fileOf, fits, NEEDED, playersOf, type Target } from './convert.ts';
import { readAll, readKey } from './firestore.ts';
import { EMPTY_GROUPS, targetsOf } from './target.ts';

function d1(what: string, ...args: string[]): string {
  const { status, stdout, stderr } = spawnSync(
    'npx',
    ['wrangler', 'd1', 'execute', 'DB', '--remote', '--yes', '--json']
      .concat('--config', 'worker/wrangler.jsonc')
      .concat(args),
    { encoding: 'utf8', maxBuffer: 1e8 },
  );
  if (status === 0) return stdout;
  // Which rule of the tables refused is safe to say; the rest may quote a row.
  const rule = /[A-Z ]+ constraint failed(: [\w., ]+)?/.exec(`${stdout}${stderr}`)?.[0];
  throw new Error(`${what}${rule ? ` (${rule})` : ''}`);
}

function emptyGroups(): Target[] {
  const said = d1('The server’s database did not answer', '--command', EMPTY_GROUPS);
  // The tool may say something of its own before the answer.
  const answer: unknown = JSON.parse(said.slice(Math.max(said.search(/^\[$/m), 0)));
  const first: unknown = Array.isArray(answer) ? answer[0] : undefined;
  if (!isRecord(first) || !Array.isArray(first.results))
    throw new Error('The server’s database gave an unexpected answer');
  return targetsOf(first.results);
}

async function run() {
  const documents = await readAll(readKey(process.env.FIREBASE_SERVICE_ACCOUNT ?? ''), NEEDED);
  const { players } = playersOf(documents, LEGACY);
  const [target, ...more] = emptyGroups().filter((group) => fits(group, players));
  if (!target)
    throw new Error(
      'No group is waiting for the game. Open one on the site, under the very name you had in the old game, and add nothing to it',
    );
  if (more.length)
    throw new Error('More than one empty group could take the game. Delete all but one');

  const { changes, taken, left } = convert(documents, target, LEGACY, Date.now());
  const folder = mkdtempSync(join(tmpdir(), 'import-'));
  try {
    const file = join(folder, 'import.sql');
    writeFileSync(file, fileOf(changes), { mode: 0o600 });
    d1('The database refused the game, and nothing was written', '--file', file);
  } finally {
    rmSync(folder, { recursive: true });
  }
  console.log('The game is in the group. Brought over:');
  for (const [table, count] of Object.entries(taken)) console.log(`  ${table}: ${count}`);
  console.log(`Left out, because they made no sense: ${left}`);
}

try {
  await run();
} catch (error) {
  console.log(`::error::${error instanceof Error ? error.message : 'The import failed'}`);
  process.exitCode = 1;
}
