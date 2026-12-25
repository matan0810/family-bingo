import { expect, it } from 'vitest';
import { starsAt } from './drag';

it('gives more stars the further a card is dragged, and none the other way', () => {
  expect([-200, -30, 0, 30, 60, 120, 400].map(starsAt)).toEqual([0, null, null, null, 1, 2, 3]);
});
