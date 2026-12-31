/**
 * Lists every release that should exist on GitHub: the past releases in
 * release-history.json and the current version at the given commit. Writes each
 * release's notes to a file and prints one tab-separated line per release, oldest first:
 *
 *   tag  commit  title  notes-file  is-latest
 *
 *   node scripts/release-plan.ts <current commit> <notes directory>
 *
 * The Deploy workflow creates whichever of these releases do not exist yet.
 */
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { checkRelease, releasedSections } from './changelog.ts';
import { pastReleases, project, readText } from './project.ts';

const [currentCommit, notesDir] = process.argv.slice(2);
if (!currentCommit || !notesDir) {
  throw new Error('Usage: node scripts/release-plan.ts <current commit> <notes directory>');
}

const { version: currentVersion } = project();
const history = pastReleases();
const sections = new Map(
  releasedSections(readText('CHANGELOG.md')).map((section) => [section.version, section]),
);

// 0.0.0 is the template's starting point, never a release: the first is 0.1.0.
const current =
  currentVersion === '0.0.0' ? [] : [{ version: currentVersion, commit: currentCommit }];
const releases = [...history, ...current];
await mkdir(notesDir, { recursive: true });

for (const { version, commit } of releases) {
  const section = sections.get(version);
  if (!section) throw new Error(`CHANGELOG.md has no section for ${version}`);
  checkRelease({ version, commit, date: section.date });
  const notesFile = join(notesDir, `v${version}.md`);
  await writeFile(notesFile, `${section.body}\n`);
  const isLatest = version === currentVersion;
  console.log(
    [`v${version}`, commit, `v${version} (${section.date})`, notesFile, isLatest].join('\t'),
  );
}
