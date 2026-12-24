/**
 * What keeps the game: Firebase today (src/firebase/), the owner's server next (src/server/). Each
 * gives the same things by the same names, `@backend` is the one this build is made with
 * (vite.config.ts), and nothing outside those folders knows which.
 */
import type { ComponentType } from 'react';
import type { Win } from '../../shared/game/config';
import type { Item, Suggestion } from '../../shared/game/types';
import type { Strings } from '../i18n/strings';
import type { DraftProps } from './draft';
import type { State } from './store';

/** Whether it was done. A failure was told to the player already. */
export type Done = Promise<boolean>;

/** What the players do to the game. Whoever calls has asked, and checked that it makes sense. */
export interface Actions {
  /** Reads what the device remembers, and starts following the game. */
  start: () => void;

  addPrediction: (about: string[], text: string) => Done;
  deletePrediction: (id: string) => Done;
  setText: (id: string, text: string) => Done;
  /** The text of a prediction that came without it; null when it may not be read. */
  readText: (id: string) => Promise<string | null>;
  rate: (id: string, stars: number) => Done;
  suggest: (item: Item, text: string) => Done;
  acceptSuggestion: (suggestion: Omit<Suggestion, 'from'>) => Done;
  declineSuggestion: (id: string) => Done;

  /** Marks a cell of my card, or takes the mark back. */
  mark: (id: string, on: boolean) => Done;
  setLook: (emoji: string) => Done;

  /** To writing or to rating, from any phase. After playing, the cards and the marks go. */
  moveTo: (phase: 'entry' | 'rate') => Done;
  deal: (size: number, win: Win) => Done;
  /** Ends the game, and keeps its results. */
  end: () => Done;
  newCard: (player: string) => Done;
  /** Frees the name of someone whose phone is out of reach. */
  freeName: (player: string) => Done;
}

/** What each asks before there is a game to show: a code and a name, or a sign-in and a group. */
export type EntryStage =
  'failed' | 'load' | 'code' | 'welcome' | 'pick' | 'signin' | 'signed' | 'groups' | 'join';

/** The screens that depend on who the players are to it. */
export interface Parts {
  /** What stands before the game on this device, or null when it is ready. */
  entryStage: (s: State, screen: string | undefined) => EntryStage | null;
  EntryScreen: ComponentType<{ stage: EntryStage }>;
  /** At the header's end while there is no game on screen. */
  Corner: ComponentType;
  /** The end of everyone's tab in the settings: changing who plays here, and leaving. */
  Leaving: ComponentType;
  /** The last tab of the settings: the game's own, or the group's. */
  GameTab: ComponentType<DraftProps & { dirty: boolean }>;
  gameTabName: (t: Strings) => string;
  maySeeGameTab: (s: State) => boolean;
  /** Whether this player may free another's name (sheets/StuckNames.tsx). */
  mayFree: (s: State, p: string) => boolean;
}
