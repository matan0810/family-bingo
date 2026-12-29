import { expect, it } from 'vitest';
import { STAMPS } from '../../shared/game/stamps';
import type { GroupSummary } from '../../shared/view';
import { pagesOf, passportOf, PER_PAGE } from './stamps';

const stamp = STAMPS.of('', 'any');
const game = (at: number, place: number, n: number) => ({
  title: `trip ${at}`,
  symbols: ['⛺'],
  stamp,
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

it('has a stamp for each finished game, the first first, and the sums', () => {
  const groups = [
    group({ past: [game(1, 1, 4), game(3, 2, 3)] }),
    group({ id: 'h', status: 'play', card: [true, false], past: [game(2, 1, 0)] }),
  ];
  const { stamps, ...sums } = passportOf(groups, () => false);
  expect(stamps.map((s) => s.at)).toEqual([1, 2, 3]);
  // First with nothing marked is no win.
  expect(sums).toEqual({ trips: 3, marks: 8, wins: 1 });
});

it('does not tell a place that was not uncovered yet', () => {
  const { stamps, wins } = passportOf(
    [group({ past: [game(1, 1, 4), game(3, 1, 5)] })],
    () => true,
  );
  expect(stamps.map((s) => [s.place, s.won])).toEqual([
    [1, true],
    [null, false],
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

it('fills a page before the next one, and has a page with none too', () => {
  const some = (n: number) => pagesOf(Array.from({ length: n }, (_, k) => k));
  expect(some(0)).toEqual([[]]);
  expect(some(PER_PAGE).map((page) => page.length)).toEqual([PER_PAGE]);
  expect(some(PER_PAGE + 1).map((page) => page.length)).toEqual([PER_PAGE, 1]);
  expect(some(PER_PAGE + 1)[0]).toEqual(some(PER_PAGE)[0]);
});
