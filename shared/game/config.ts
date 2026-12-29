/**
 * The numbers of the game, for the site and the Worker both. No imports, so the
 * browser test (Node) reads it as it is. What they mean is in DESIGN.md.
 */

export const MAX_PLAYERS = 12;
export const MIN_PLAYERS = 2;
/** The longest prediction, title, and player's name. */
export const MAX_LENGTH = { text: 140, title: 40, name: 12 } as const;

/**
 * The avatars a player can choose, each with its colour.
 */
export const EMOJIS: readonly (readonly [emoji: string, color: string])[] = [
  ['🦁', '#f59e0b'],
  ['🦄', '#ec4899'],
  ['🐬', '#3b82f6'],
  ['🐸', '#22c55e'],
  ['🐙', '#8b5cf6'],
  ['🐢', '#14b8a6'],
  ['🦊', '#f97316'],
  ['🐼', '#64748b'],
  ['🐯', '#eab308'],
  ['🐨', '#78716c'],
  ['🐷', '#f472b6'],
  ['🐵', '#a16207'],
  ['🐧', '#0ea5e9'],
  ['🦉', '#b45309'],
  ['🐝', '#ca8a04'],
  ['🦋', '#6366f1'],
  ['🐞', '#ef4444'],
  ['🦖', '#16a34a'],
  ['🐳', '#0284c7'],
  ['🦩', '#fb7185'],
  ['🐱', '#d97706'],
  ['🐰', '#d946ef'],
  ['🦈', '#0891b2'],
  ['🌵', '#65a30d'],
  ['🍕', '#dc2626'],
  ['🍉', '#e11d48'],
  ['🚀', '#7c3aed'],
  ['👽', '#84cc16'],
  ['🤖', '#06b6d4'],
  ['👻', '#a78bfa'],
];
export const COLORS: ReadonlyMap<string, string> = new Map(EMOJIS);

/** General events, about no one in particular. */
export const GENERAL = { emoji: '🌍', color: '#0ea5e9' } as const;

/** The colour of whoever has none of these: a player no longer in the game, say. */
export const NO_COLOR = '#888888';

/** What a prediction may be rated. */
export const STARS: readonly number[] = [0, 1, 2, 3];

export const SIZES = [2, 3, 4, 5] as const;
export const DEFAULT_SIZE = 3;

/** How a game is won. */
export const WINS = ['full', 'line'] as const;
export type Win = (typeof WINS)[number];

/** How the results are uncovered at the end. */
export const CEREMONIES = ['places', 'race', 'cards'] as const;
export type Ceremony = (typeof CEREMONIES)[number];

export const STATUSES = ['entry', 'rate', 'play', 'ended'] as const;
export type Status = (typeof STATUSES)[number];

/**
 * The card tuning an admin picks before making the cards: three levels each, the middle one the
 * default. `shared`: f is the part of a card drawn from the shared set, h how much larger that
 * set is. `stars`: the power stars are raised to. `mix`: how far a subject may pass its share.
 */
export const TUNE = {
  shared: [
    { f: 0.2, h: 2 },
    { f: 0.4, h: 1.5 },
    { f: 0.6, h: 1.2 },
  ],
  stars: [1, 2, 3],
  mix: [Infinity, 1, 0],
} as const;
export type TuneKey = keyof typeof TUNE;
export type Level = 0 | 1 | 2;
export type Tuning = Record<TuneKey, Level>;

/** Predictions per card for a board size: ✅ from GOOD times the cells, 👌 from once. */
export const GOOD = 2.5;
