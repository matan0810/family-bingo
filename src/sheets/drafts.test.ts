import { expect, it } from 'vitest';
import { NEW_ITEMS, PLAYERS } from '../../tests/fixtures.mjs';
import { MAX_LENGTH } from '../../shared/game/config';
import { parseDrafts } from './drafts';

const [text] = NEW_ITEMS.map((item: { text: string }) => item.text);
const [subject = '', other] = PLAYERS;

it('reads drafts back as they were kept', () => {
  const kept = { [subject]: { text, involved: [other] }, '': { text, involved: [] } };
  expect(parseDrafts(JSON.parse(JSON.stringify(kept)))).toEqual(kept);
});

it('takes nothing that is not a draft, and no more words than a prediction holds', () => {
  expect(parseDrafts(null)).toBeUndefined();
  const long = 'x'.repeat(MAX_LENGTH.text + 5);
  expect(
    parseDrafts({ [subject]: { text: long, involved: [other, 7] }, other: { text: 7 } }),
  ).toEqual({ [subject]: { text: long.slice(0, MAX_LENGTH.text), involved: [other] } });
});
