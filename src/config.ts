/**
 * Constants of the game: the Firebase project, the one-time migration seed, the avatars and the
 * numbers. No imports, so the tests and the rules' tests (Node) read it as it is. Texts are in
 * src/i18n/.
 */

export const FIREBASE = {
  apiKey: 'AIzaSyCvZu7ozy2-NFuE1ysuIU_EnFbO12LntVE',
  authDomain: 'family-bingo-4c8e7.firebaseapp.com',
  projectId: 'family-bingo-4c8e7',
  storageBucket: 'family-bingo-4c8e7.firebasestorage.app',
  messagingSenderId: '564240750544',
  appId: '1:564240750544:web:706f367543d2903c660bd5',
};

/**
 * Title, players, founders and admins all come from config/settings. LEGACY is only a one-time
 * migration from the first version, where they were fixed in the code: when config/settings does
 * not exist yet, the app creates it from these, so the running game carries on unchanged.
 */
export const LEGACY = {
  title: '',
  players: ['אבא', 'אמא', 'מתן', 'אורי', 'עדי', 'הדר'],
  founders: ['מתן', 'אורי'],
  admins: [] as string[],
};

export const MAX_PLAYERS = 12;
export const MIN_PLAYERS = 2;
export const MIN_CODE = 3;
/** The longest prediction, title, player's name and family code. */
export const MAX_LENGTH = { text: 140, title: 40, name: 12, code: 40 } as const;

/**
 * The avatars a player can choose (looks/{player}), each with its colour. The same list is in
 * firestore.rules: change both.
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

export const SIZES = [2, 3, 4, 5] as const;
export const DEFAULT_SIZE = 3;

/** How a game is won (game/state.win; no field means full, as before the choice existed). */
export const WINS = ['full', 'line'] as const;
export type Win = (typeof WINS)[number];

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

/** The welcome screen's little card. */
export const MINI = ['🚗', '☕', '📸', '😴', '🍕', '🎵', '🗺️', '🍦', '🏖️'] as const;
