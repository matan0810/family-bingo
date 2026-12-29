/**
 * The app's state: one object, never changed in place. The group (server/group.ts) and the
 * actions replace parts of it with update(); components read it with useGame().
 */
import { type Tuning, type Win } from '../../shared/game/config';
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
import { createValue } from '../hooks/value';

/** The dialog open over the screen. The settings and how to play have addresses instead. */
export type OpenDialog =
  | { kind: 'cell'; id: string }
  | { kind: 'edit' | 'suggest'; id: string }
  /** A new prediction, about one player or, with null, a general event. */
  | { kind: 'write'; subject: string | null }
  | { kind: 'board'; player: string };

interface Nudge {
  player: string;
  id: string;
}

export interface State {
  // This device
  /** Whether an account is signed in. */
  signedIn: boolean;
  /** The name I play as in the group. */
  me: string | null;
  /** What is on screen may be old: the server could not be reached. */
  offline: boolean;

  // The group's game (server/state.ts)
  /** It has come. */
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
  /** The names someone has joined by, with the member's id. */
  claims: Record<string, string>;
  /** Suggested wordings: for my predictions, and those I sent. */
  suggestionsIn: Suggestion[];
  suggestionsOut: Suggestion[];
  /**
   * What the server tells instead of what this player may not see: how far each rater has come,
   * and the average stars the cards are drawn by.
   */
  hidden: {
    progress: Record<string, { done: number; total: number }>;
    averages: ReadonlyMap<string, number>;
  };

  // The screen
  dialog: OpenDialog | null;
  /** The results, uncovered before, are being uncovered again. */
  replaying: boolean;
  /** "Also on your card", the first one on screen. */
  nudges: Nudge[];
  /** The admin's choices before the cards are made; null until chosen. */
  pick: { size: number | null; win: Win | null; tune: Tuning };
}

/** The author of a prediction, when this player may not know who it is. */
export const UNTOLD = '';

export const START: State = {
  signedIn: false,
  me: null,
  offline: false,
  live: false,
  config: { title: '', players: [], owners: [], admins: [] },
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
  hidden: { progress: {}, averages: new Map() },
  dialog: null,
  replaying: false,
  nudges: [],
  pick: { size: null, win: null, tune: { shared: 1, stars: 1, mix: 1 } },
};

const state = createValue(START);
export const { get: getState, subscribe, useValue: useGame } = state;
export const update = (change: Partial<State>) => state.set({ ...state.get(), ...change });

export const openDialog = (dialog: OpenDialog) => update({ dialog });
export const closeDialog = () => update({ dialog: null });
/** Once what `dialog` was for is done: closes it, unless it was closed meanwhile and another opened. */
export const finishDialog = (dialog: OpenDialog | null) => {
  if (getState().dialog === dialog) closeDialog();
};
