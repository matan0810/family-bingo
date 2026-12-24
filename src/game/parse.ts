/**
 * Everything that comes from outside (Firestore, a backup file) passes here: checked field by
 * field, never cast. A document that makes no sense is left out; a bad field gets its default.
 */
import { STATUSES, WINS } from '../../shared/game/config.ts';
import type {
  Cards,
  Config,
  Game,
  Item,
  MarkEvent,
  Marks,
  MaybeStamp,
  PastGame,
  Rating,
  Stamp,
  Suggestion,
} from '../../shared/game/types';

export const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);
const field = (v: unknown, key: string): unknown => (isRecord(v) ? v[key] : undefined);
export const str = (v: unknown, key: string) => {
  const x = field(v, key);
  return typeof x === 'string' ? x : '';
};
const num = (v: unknown, key: string, fallback: number) => {
  const x = field(v, key);
  return typeof x === 'number' && Number.isFinite(x) ? x : fallback;
};
const flag = (v: unknown, key: string) => field(v, key) === true;
const strings = (x: unknown) =>
  Array.isArray(x) ? x.filter((y): y is string => typeof y === 'string' && y !== '') : [];
const listOf = <T>(x: unknown, parse: (v: unknown) => T | null): T[] =>
  Array.isArray(x) ? x.map(parse).filter((y): y is T & {} => y !== null) : [];

const isStamp = (v: unknown): v is Stamp =>
  typeof v === 'object' && v !== null && 'seconds' in v && typeof v.seconds === 'number';
/** The object itself, not a copy: the rules accept a time written back only if it is the same. */
const stamp = (v: unknown, key: string): MaybeStamp => {
  const x = field(v, key);
  return isStamp(x) ? x : null;
};

/** The names in `about`; a prediction of the first version holds a single name. */
export const aboutOf = (about: unknown) => strings(Array.isArray(about) ? about : [about]);

export function parseConfig(v: unknown): Config | null {
  const players = strings(field(v, 'players'));
  if (!players.length) return null;
  return {
    title: str(v, 'title'),
    players,
    founders: strings(field(v, 'founders')),
    admins: strings(field(v, 'admins')),
  };
}

export function parseItem(id: string, v: unknown): Item | null {
  const author = str(v, 'author');
  if (!author) return null;
  const text = str(v, 'text');
  return {
    id,
    about: aboutOf(field(v, 'about')),
    author,
    weight: num(v, 'weight', 1),
    at: stamp(v, 'at'),
    ...(text && { text }),
  };
}

function parseCards(x: unknown): Cards {
  if (!isRecord(x)) return {};
  return Object.fromEntries(Object.entries(x).map(([p, ids]) => [p, strings(ids)]));
}

export function parseGame(v: unknown): Game {
  const status = STATUSES.find((s) => s === field(v, 'status')) ?? 'entry';
  const size = num(v, 'size', 0);
  const win = WINS.find((w) => w === field(v, 'win'));
  const at = stamp(v, 'at');
  // A field that is not there stays out: Firestore refuses to write an undefined one.
  return {
    status,
    cards: parseCards(field(v, 'cards')),
    ...(size && { size }),
    ...(win && { win }),
    ...(at && { at }),
  };
}

export const parseMarks = (v: unknown): Marks => ({
  marked: strings(field(v, 'marked')),
  bingo: flag(v, 'bingo'),
  blackout: flag(v, 'blackout'),
  bingoAt: stamp(v, 'bingoAt'),
  blackoutAt: stamp(v, 'blackoutAt'),
});

export function parseRating(v: unknown): Rating | null {
  const item = str(v, 'item');
  const player = str(v, 'player');
  return item && player ? { item, player, stars: num(v, 'stars', 0) } : null;
}

export function parseEvent(v: unknown): MarkEvent | null {
  const item = str(v, 'item');
  const player = str(v, 'player');
  return item && player ? { item, player, at: stamp(v, 'at') } : null;
}

export function parseSuggestion(id: string, v: unknown): Suggestion | null {
  const item = str(v, 'item');
  return item ? { id, item, from: str(v, 'from'), text: str(v, 'text') } : null;
}

export const parsePast = (id: string, v: unknown): PastGame => ({
  id,
  at: stamp(v, 'at'),
  size: num(v, 'size', 0),
  title: str(v, 'title'),
  results: listOf(field(v, 'results'), (r) => {
    const p = str(r, 'p');
    if (!p) return null;
    return {
      p,
      place: num(r, 'place', 0),
      n: num(r, 'n', 0),
      bingo: flag(r, 'bingo'),
      blackout: flag(r, 'blackout'),
    };
  }),
  prophets: listOf(field(v, 'prophets'), (r) => {
    const p = str(r, 'p');
    return p ? { p, n: num(r, 'n', 0) } : null;
  }),
});

/** A record of parsed values, without those that make no sense. */
export function parseRecord<T>(v: unknown, parse: (v: unknown) => T | null): Record<string, T> {
  if (!isRecord(v)) return {};
  return Object.fromEntries(
    Object.entries(v).flatMap(([key, one]) => {
      const parsed = parse(one);
      return parsed === null ? [] : [[key, parsed]];
    }),
  );
}
