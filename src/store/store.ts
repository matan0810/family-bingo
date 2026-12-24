/**
 * The app's state: one object, never changed in place. Firestore's listeners (data.ts) and the
 * actions replace parts of it with update(); components read it with useGame().
 */
import { type Tuning, type Win } from '../../shared/game/config';
import { LEGACY } from '../config';
import type {
  Config,
  Game,
  Item,
  MarkEvent,
  Marks,
  PastGame,
  Rating,
  Suggestion,
} from '../../shared/game/types';
import { readSaved, writeSaved } from '../hooks/storage';
import { createValue } from '../hooks/value';
import { SAVED } from '../saved';

/** The dialog open over the screen. The settings and how to play have addresses instead. */
export type OpenDialog =
  { kind: 'cell'; id: string } | { kind: 'edit' | 'suggest'; id: string } | { kind: 'look' };

export interface Nudge {
  player: string;
  id: string;
}

export interface State {
  // This device
  /** The name it plays as. */
  me: string | null;
  /** Its anonymous sign-in. */
  uid: string | null;
  /** Whether it entered the family code. */
  member: boolean;
  /** The name recorded in members/{uid}, by which the rules know the player. */
  memberName: string | null;
  welcomed: boolean;
  /** The code of a connection error that leaves nothing to show. */
  failure: string | null;
  wrongCode: boolean;
  /** What is on screen may be old: the server could not be reached. */
  offline: boolean;

  // The shared game (Firestore)
  /** Every source has delivered at least once. */
  live: boolean;
  config: Config;
  items: Item[];
  game: Game;
  marks: Record<string, Marks>;
  /** The emoji each player chose. */
  looks: Record<string, string>;
  ratings: Rating[];
  pastGames: PastGame[];
  events: Record<string, MarkEvent>;
  /** Which device (uid) holds each name. */
  claims: Record<string, string>;
  /** Suggested wordings: for this device's predictions, and sent from it. */
  suggestionsIn: Suggestion[];
  suggestionsOut: Suggestion[];
  /** Texts of predictions by id, fetched one by one: 'loading', or null when not readable. */
  texts: Record<string, { text: string | null } | 'loading'>;

  /**
   * What the server tells instead of what this player may not see: how far each rater has come,
   * and the average stars the cards are drawn by. Null where everything is here to count.
   */
  hidden: {
    progress: Record<string, { done: number; total: number }>;
    averages: ReadonlyMap<string, number>;
  } | null;

  // The screen
  dialog: OpenDialog | null;
  /** "Also on your card", the first one on screen. */
  nudges: Nudge[];
  /** The admin's choices before the cards are made; null until chosen. */
  pick: { size: number | null; win: Win | null; tune: Tuning };
}

/** The author of a prediction, when this player may not know who it is. */
export const UNTOLD = '';

export const START: State = {
  me: null,
  uid: null,
  member: false,
  memberName: null,
  welcomed: false,
  failure: null,
  wrongCode: false,
  offline: false,
  live: false,
  config: LEGACY,
  items: [],
  game: { status: 'entry', cards: {} },
  marks: {},
  looks: {},
  ratings: [],
  pastGames: [],
  events: {},
  claims: {},
  suggestionsIn: [],
  suggestionsOut: [],
  texts: {},
  hidden: null,
  dialog: null,
  nudges: [],
  pick: { size: null, win: null, tune: { shared: 1, stars: 1, mix: 1 } },
};

const state = createValue(START);
export const { get: getState, subscribe, useValue: useGame } = state;
export const update = (change: Partial<State>) => state.set({ ...state.get(), ...change });

/** What this device remembers. */
export const readDevice = () =>
  update({ me: readSaved(SAVED.me), welcomed: readSaved(SAVED.welcomed) !== null });

export function setMe(me: string | null) {
  writeSaved(SAVED.me, me);
  update({ me });
}
export function setWelcomed() {
  writeSaved(SAVED.welcomed, '1');
  update({ welcomed: true });
}
export const openDialog = (dialog: OpenDialog) => update({ dialog });
export const closeDialog = () => update({ dialog: null });
