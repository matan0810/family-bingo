import { COLORS, type Status } from '../../shared/game/config.ts';
import type { MaybeStamp } from '../../shared/game/types.ts';
import { newId } from '../../shared/ids.ts';
import {
  parseConfig,
  parseEvent,
  parseGame,
  parseItem,
  parseMarks,
  parsePast,
  parseRating,
  parseSuggestion,
  str,
} from '../../src/game/parse.ts';

/**
 * The game kept in Firebase, as rows for the server's tables (worker/migrations/). Pure: it reads
 * what it is given and says what to insert. Names become members' ids, and every id is new.
 */

/** Firestore's documents by collection, then by id. */
export type Documents = Readonly<Record<string, ReadonlyMap<string, unknown> | undefined>>;

/** An empty group on the server, that the game may go into. */
export interface Target {
  id: string;
  createdAt: number;
  members: readonly { id: string; name: string; emoji: string | null }[];
}

type Value = string | number | null;
export interface Change {
  sql: string;
  values: Value[];
}
export interface Imported {
  changes: Change[];
  /** How many of each were taken, and how many made no sense and were left. No names, no texts. */
  taken: Record<string, number>;
  left: number;
}

const COLLECTIONS = {
  config: 'config',
  items: 'items',
  texts: 'texts',
  ratings: 'ratings',
  looks: 'looks',
  game: 'game',
  marks: 'marks',
  events: 'events',
  suggestions: 'suggestions',
  history: 'history',
} as const;
export const NEEDED = Object.values(COLLECTIONS);

const SIZES = [2, 3, 4, 5];
const same = (a: string, b: string) => key(a) === key(b);
/** As the database compares names: SQLite's NOCASE folds only the Latin letters. */
const key = (name: string) => name.trim().replace(/[A-Z]/g, (c) => c.toLowerCase());
const ms = (stamp: MaybeStamp | undefined) => (stamp ? Math.round(stamp.seconds * 1000) : null);

/** The players' settings; those of the first version when they were never saved. */
export function playersOf(documents: Documents, legacy: unknown) {
  const config = parseConfig(documents.config?.get('settings')) ?? parseConfig(legacy);
  if (!config) throw new Error('There are no players in the old game');
  return config;
}

/** Whether a group is the one opened for the game: everyone in it played. */
export const fits = (target: Target, players: readonly string[]) =>
  target.members.length > 0 &&
  target.members.every((m) => players.some((name) => same(name, m.name)));

export function convert(
  documents: Documents,
  target: Target,
  legacy: unknown,
  now: number,
): Imported {
  const config = playersOf(documents, legacy);
  const all = (name: keyof typeof COLLECTIONS) => [...(documents[name] ?? new Map())];
  const changes: Change[] = [];
  const taken: Record<string, number> = {};
  let left = 0;
  const change = (sql: string, ...values: Value[]) => changes.push({ sql, values });
  const insert = (table: string, row: Record<string, Value>) => {
    const columns = Object.keys(row);
    const places = columns.map((_, k) => `?${k + 1}`);
    change(
      `INSERT INTO ${table} (${columns.join(', ')}) VALUES (${places.join(', ')})`,
      ...Object.values(row),
    );
    taken[table] = (taken[table] ?? 0) + 1;
  };
  /** What a parser made of a document, or nothing, counted. */
  const kept = <T>(parsed: T | null | undefined): T[] => {
    if (parsed !== null && parsed !== undefined) return [parsed];
    left++;
    return [];
  };

  // ---- the people ----
  const ids = new Map<string, string>();
  const emojis = new Set(target.members.map((m) => m.emoji));
  const looks = documents.looks;
  const person = (name: string, active: boolean) => {
    const known = ids.get(key(name));
    if (known !== undefined) return known;
    const place = ids.size;
    const here = target.members.find((m) => same(m.name, name));
    const chosen = str(looks?.get(name), 'e');
    const emoji = COLORS.has(chosen) && !emojis.has(chosen) ? chosen : null;
    if (emoji) emojis.add(emoji);
    const id = here?.id ?? newId();
    ids.set(key(name), id);
    // In the order of the old game: the emoji of who chose none goes by it.
    const joined = target.createdAt + place;
    if (here)
      change(
        'UPDATE members SET emoji = COALESCE(emoji, ?1), joined_at = ?2 WHERE id = ?3',
        emoji,
        joined,
        id,
      );
    else
      insert('members', {
        id,
        group_id: target.id,
        user: null,
        name: name.trim(),
        role: active && [...config.founders, ...config.admins].includes(name) ? 'admin' : 'member',
        emoji,
        active: active ? 1 : 0,
        joined_at: joined,
      });
    return id;
  };
  for (const name of config.players) person(name, true);
  /** Someone who is no player any more: what they wrote is kept aside with them. */
  const anyone = (name: string) => person(name, false);

  // ---- the predictions ----
  const predictions = new Map<string, string>();
  for (const [old, data] of all('items'))
    for (const item of kept(parseItem(old, data))) {
      const text = item.text ?? str(documents.texts?.get(old), 'text');
      if (!text.trim()) {
        left++;
        continue;
      }
      const id = newId();
      predictions.set(old, id);
      insert('predictions', {
        id,
        group_id: target.id,
        author: anyone(item.author),
        text,
        created_at: ms(item.at) ?? target.createdAt,
      });
      [...new Set(item.about.map(anyone))].forEach((member, place) =>
        insert('about', { prediction: id, place, member }),
      );
    }

  /** One each for a prediction and a person: the tables refuse a second. */
  const once = () => {
    const seen = new Set<string>();
    return (prediction: string, member: string) => {
      const pair = `${prediction} ${member}`;
      return !seen.has(pair) && Boolean(seen.add(pair));
    };
  };

  const newRating = once();
  for (const [, data] of all('ratings'))
    for (const { item, player, stars } of kept(parseRating(data))) {
      const prediction = predictions.get(item);
      const valid = Number.isInteger(stars) && stars >= 0 && stars <= 3;
      if (!prediction || !valid || !newRating(prediction, anyone(player))) left++;
      else insert('ratings', { prediction, member: anyone(player), stars });
    }

  const newSuggestion = once();
  for (const [old, data] of all('suggestions'))
    for (const { item, from, text } of kept(parseSuggestion(old, data))) {
      const prediction = predictions.get(item);
      if (!prediction || !from || !text.trim() || !newSuggestion(prediction, anyone(from))) left++;
      else
        insert('suggestions', {
          id: newId(),
          prediction,
          member: anyone(from),
          text,
          created_at: now,
        });
    }

  // ---- the game ----
  const game = parseGame(documents.game?.get('state'));
  const dealt = game.status === 'play' || game.status === 'ended';
  const cards = Object.entries(dealt ? game.cards : {}).filter(([, card]) => card.length);
  const size = game.size ?? Math.sqrt(cards[0]?.[1].length ?? 0);
  const playable = SIZES.includes(size) && cards.every(([, card]) => card.length === size * size);
  if (dealt && !playable) throw new Error('The cards of the old game do not fit its size');
  const status: Status = game.status;
  const started = dealt ? (ms(game.at) ?? now) : null;
  change(
    `UPDATE groups SET status = ?1, size = ?2, win = ?3, started_at = ?4, version = version + 1
      WHERE id = ?5`,
    status,
    dealt ? size : null,
    game.win ?? 'full',
    started,
    target.id,
  );
  const events = new Map(
    all('events').flatMap(([, data]) =>
      kept(parseEvent(data)).map((e) => [`${e.item} ${e.player}`, ms(e.at)] as const),
    ),
  );
  for (const [player, card] of cards) {
    const marks = parseMarks(documents.marks?.get(player));
    const marked = new Set(marks.marked);
    // A mark from before the journal: no later than the bingo it is part of.
    const unknown = ms(marks.bingoAt) ?? started;
    card.forEach((item, place) => {
      const prediction = predictions.get(item) ?? null;
      if (!prediction) left++;
      const at = marked.has(item) ? (events.get(`${item} ${player}`) ?? unknown) : null;
      insert('cards', {
        member: anyone(player),
        place,
        prediction,
        marked_at: prediction ? at : null,
      });
    });
  }

  // ---- the games before it ----
  for (const [old, data] of all('history')) {
    const past = parsePast(old, data);
    if (!past.results.length) {
      left++;
      continue;
    }
    insert('past_games', {
      id: newId(),
      group_id: target.id,
      ended_at: ms(past.at) ?? target.createdAt,
      title: past.title,
      size: past.size,
      results: JSON.stringify(past.results.map((r) => ({ ...r, p: anyone(r.p) }))),
      prophets: JSON.stringify(past.prophets.map((r) => ({ ...r, p: anyone(r.p) }))),
    });
  }
  return { changes, taken, left };
}

const literal = (value: Value) =>
  value === null
    ? 'NULL'
    : typeof value === 'number'
      ? String(Math.trunc(value))
      : // As bytes, so that no text can end its quotes or split the file.
        `CAST(X'${Buffer.from(value).toString('hex')}' AS TEXT)`;

/** The changes as one SQL file, which D1 takes whole or not at all. */
export const fileOf = (changes: readonly Change[]) =>
  changes
    .map(({ sql, values }) => {
      const filled = sql.replace(/\?(\d+)/g, (_, k: string) =>
        literal(values[Number(k) - 1] ?? null),
      );
      return `${filled};\n`;
    })
    .join('');
