import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { SAVED } from './saved';

it("starts every saved name with the repository's name, once each", () => {
  const { name }: { name: string } = JSON.parse(readFileSync('package.json', 'utf8'));
  const names = Object.values(SAVED);
  for (const saved of names) expect(saved.startsWith(`${name}:`), saved).toBe(true);
  expect(new Set(names).size).toBe(names.length);
});
