/** What the cards will be like, told before they are made. */
import { average, addOne } from '../lists';
import { GOOD } from './config';
import { subjectOf } from './predictions';
import type { Item } from './types';

/** What sets of cards feel like: cells two cards share, and the most one person gets on a card. */
export function cardStats(
  deals: readonly (readonly string[][])[],
  byId: ReadonlyMap<string, Item>,
) {
  const shared: number[] = [];
  const top: number[] = [];
  for (const cards of deals)
    for (const [x, card] of cards.entries()) {
      for (const other of cards.slice(x + 1))
        shared.push(card.filter((id) => other.includes(id)).length);
      const per = new Map<string, number>();
      for (const id of card) {
        const i = byId.get(id);
        const p = i && subjectOf(i);
        if (p) addOne(per, p);
      }
      top.push(Math.max(0, ...per.values()));
    }
  return { shared: average(shared), top: average(top) };
}

/** Whether the smallest pool a card draws from is enough for an n × n board. */
export const enough = (least: number, n: number) =>
  least >= Math.ceil(GOOD * n * n) ? '✅' : least >= n * n ? '👌' : '❌';
