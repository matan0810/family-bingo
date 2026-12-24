import type { Status, Win } from '../config';

/** A Firestore server time; missing while a write made offline is still on its way. */
export interface Stamp {
  readonly seconds: number;
}
export type MaybeStamp = Stamp | null;

/** config/settings */
export interface Config {
  title: string;
  players: string[];
  founders: string[];
  admins: string[];
}

/**
 * items/{id}. `about` is [subject, ...involved], or [] for a general event. `text` only on a
 * prediction of the first version, until its author's device moves it (store/predictions.ts).
 */
export interface Item {
  id: string;
  about: string[];
  author: string;
  weight: number;
  at: MaybeStamp;
  text?: string;
}

export type Cards = Record<string, string[]>;

/** game/state */
export interface Game {
  status: Status;
  cards: Cards;
  size?: number;
  win?: Win;
  at?: Stamp;
}

/** marks/{player} */
export interface Marks {
  marked: string[];
  bingo: boolean;
  blackout: boolean;
  bingoAt: MaybeStamp;
  blackoutAt: MaybeStamp;
}

/** ratings/{item}_{player} */
export interface Rating {
  item: string;
  player: string;
  stars: number;
}

/** events/{item}_{player}: when a cell was marked */
export interface MarkEvent {
  item: string;
  player: string;
  at: MaybeStamp;
}

/** suggestions/{id} */
export interface Suggestion {
  id: string;
  item: string;
  from: string;
  text: string;
}

export interface PastResult {
  p: string;
  place: number;
  n: number;
  bingo: boolean;
  blackout: boolean;
}
export interface Prophet {
  p: string;
  n: number;
}

/** history/{id} */
export interface PastGame {
  id: string;
  at: MaybeStamp;
  size: number;
  title: string;
  results: PastResult[];
  prophets: Prophet[];
}
