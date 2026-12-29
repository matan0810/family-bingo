import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';

it('gives the licence of every package that is in the site', () => {
  const pkg: { dependencies: Record<string, string> } = JSON.parse(
    readFileSync('package.json', 'utf8'),
  );
  const given = readFileSync('public/licenses.txt', 'utf8').split('\n');
  for (const name of Object.keys(pkg.dependencies)) expect(given).toContain(`- ${name}`);
});
