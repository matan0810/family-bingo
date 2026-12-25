import type { Ceremony, Status, Win } from './config';

/** A time, as the server told it; null while it is not known. */
export interface Stamp {
  readonly seconds: number;
}
export type MaybeStamp = Stamp | null;

/** The group, by its people's names. */
export interface Config {
  title: string;
  players: string[];
  owners: string[];
  admins: string[];
}

/**
 * A prediction. `about` is [subject, ...involved], or [] for a general event. `text` only where
 * this player may read it.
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
  ceremony?: Ceremony;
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
