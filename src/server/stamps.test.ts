import { expect, it } from 'vitest';
import type { GroupSummary } from '../../shared/view';
import { passportOf } from './stamps';

const game = (at: number, place: number, n: number) => ({
  title: `trip ${at}`,
  symbols: ['⛺'],
  at,
  place,
  n,
});
const group = (more: Partial<GroupSummary>): GroupSummary => ({
  id: 'g',
  title: 'now',
  status: 'ended',
  members: [],
  ...more,
});

it('has a stamp for each finished game, the last first, and the sums', () => {
  const groups = [
    group({ past: [game(1, 1, 4), game(3, 2, 3)] }),
    group({ id: 'h', status: 'play', card: [true, false], past: [game(2, 1, 0)] }),
  ];
  const { stamps, ...sums } = passportOf(groups, () => false);
  expect(stamps.map((s) => s.at)).toEqual([3, 2, 1]);
  expect(stamps.map((s) => s.nth)).toEqual([2, 1, 0]);
  // First with nothing marked is no win.
  expect(sums).toEqual({ trips: 3, marks: 8, wins: 1 });
});

it('does not tell a place that was not uncovered yet', () => {
  const { stamps, wins } = passportOf(
    [group({ past: [game(1, 1, 4), game(3, 1, 5)] })],
    () => true,
  );
  expect(stamps.map((s) => [s.place, s.won])).toEqual([
    [null, false],
    [1, true],
  ]);
  expect(wins).toBe(1);
});

it('is empty before the first trip ends, and with an older server', () => {
  expect(passportOf([group({ status: 'entry' })], () => false)).toEqual({
    stamps: [],
    marks: 0,
    trips: 0,
    wins: 0,
  });
});
