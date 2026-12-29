import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { en } from './en';
import { he } from './he';
import { defaultLanguage } from './strings';

function shape(value: unknown): unknown {
  if (typeof value === 'function') return 'function';
  if (typeof value === 'object' && value !== null)
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, shape(v)]));
  return typeof value;
}

describe('strings', () => {
  it('the words downloaded later need nothing of the site: it waits for them before it starts', () => {
    const imports = readFileSync(new URL('./en.ts', import.meta.url), 'utf8').match(/^import .*/gm);
    for (const line of imports ?? []) expect(line).toMatch(/^import type /);
  });

  it('English has exactly the keys Hebrew has, of the same kind', () => {
    expect(shape(en)).toEqual(shape(he));
  });

  it('no text is left empty', () => {
    const walk = (v: unknown): string[] =>
      typeof v === 'string'
        ? [v]
        : typeof v === 'object' && v
          ? Object.values(v).flatMap(walk)
          : [];
    for (const lang of [he, en]) expect(walk(lang).every((s) => s.trim())).toBe(true);
  });

  it('one is said in words of one, not of many', () => {
    for (const t of [he, en])
      for (const text of [
        t.stars(1),
        t.predictionCount(1),
        t.crowdNote(1, ''),
        t.predictableNote(1, ''),
        t.seerNote('', 1),
        t.newCardAsk('', 1),
        t.group.players(1),
        t.game.wrote(1),
        t.admin.days(1),
        t.ceremony.left(1),
      ])
        // "1" is either alone, after a colon, or before a word of one.
        expect(text).not.toMatch(/(?<!: )\b1 (?!star\b|player\b)/);
  });

  it('picks Hebrew for Hebrew browsers and Israeli clocks', () => {
    expect(defaultLanguage(['he-IL', 'en'])).toBe('he');
    expect(defaultLanguage(['en-US'], 'Asia/Jerusalem')).toBe('he');
    expect(defaultLanguage(['en-US'], 'Europe/London')).toBe('en');
  });
});
