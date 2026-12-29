/** Who is in a prediction, and what may be done with it. */
import type { Item } from './types';

/** The one a prediction counts for; the others in `about` are involved. None: a general event. */
export const subjectOf = (i: Pick<Item, 'about'>): string | undefined => i.about[0];
export const involves = (i: Pick<Item, 'about'>, p: string) => i.about.includes(p);

/** By or about a removed player: kept, but out of the rating and the cards. */
export const isActive = (i: Item, players: readonly string[]) =>
  players.includes(i.author) && i.about.every((x) => players.includes(x));

/** Nobody rates what is about them or by them. */
export const mayRate = (i: Pick<Item, 'about' | 'author'>, p: string) =>
  i.author !== p && !involves(i, p);
