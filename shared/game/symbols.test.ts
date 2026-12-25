import { expect, it } from 'vitest';
import { FLAGS, SCENES, SYMBOLS } from './symbols';

it('has every symbol once, each a single emoji', () => {
  const all = [...SCENES.flat(), ...FLAGS.map(({ flag }) => flag)];
  expect(new Set(all).size).toBe(all.length);
  expect(SYMBOLS.size).toBe(all.length);
  const graphemes = new Intl.Segmenter('en', { granularity: 'grapheme' });
  for (const one of all) {
    expect([...graphemes.segment(one)], one).toHaveLength(1);
    // They are stored with spaces between them.
    expect(one).not.toMatch(/\s/);
  }
});

it('has flags by the regions of ISO 3166', () => {
  expect(FLAGS.find(({ region }) => region === 'IL')?.flag).toBe('🇮🇱');
  const names = new Intl.DisplayNames('en', { type: 'region' });
  for (const { region } of FLAGS) expect(names.of(region)).not.toBe(region);
});
