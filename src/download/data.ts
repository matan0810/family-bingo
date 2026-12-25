/**
 * What a player may take home of a game: only what is open to them now, by names. One shape for
 * both files: the JSON is this, and the spreadsheet is its tables (sheets.ts).
 */
import type { AuditEntry } from '../../shared/audit';
import type { Status } from '../../shared/game/config';
import { averageStars } from '../../shared/game/logic';
import type { MaybeStamp } from '../../shared/game/types';
import { cardOf, itemsById, marksOf, ranking, sizeOf } from '../store/select';
import { UNTOLD, type State } from '../store/store';

/** A time in the JSON: ISO, in UTC. */
type Time = string | null;

export interface GameData {
  app: 'family-bingo';
  /** Of this shape. */
  version: 3;
  downloadedAt: string;
  title: string;
  status: Status;
  players: string[];
  /** Once the game ended: before that, nobody sees them whole. */
  results: {
    place: number;
    player: string;
    marked: number;
    cells: number;
    bingoAt: Time;
    fullAt: Time;
  }[];
  predictions: {
    text: string;
    /** Its subject first; nobody for a general one. */
    about: string[];
    author: string | null;
    stars: number | null;
    markedBy: { player: string; at: Time }[];
  }[];
  cards: { player: string; cell: number; prediction: string | null; markedAt: Time }[];
  pastGames: {
    title: string;
    endedAt: Time;
    size: number;
    results: { place: number; player: string; marked: number }[];
  }[];
  /** For those who may read it. */
  log?: { at: string; who: string | null; what: string; whom: string | null }[];
}

const time = (at: MaybeStamp | undefined): Time =>
  at ? new Date(at.seconds * 1000).toISOString() : null;

export function gameData(
  s: State,
  title: string,
  now: Date,
  log?: readonly AuditEntry[],
  nameOf: (id: string) => string | null = () => null,
): GameData {
  const ended = s.game.status === 'ended';
  const cells = sizeOf(s) ** 2;
  const stars = averageStars(s.ratings);
  const items = itemsById(s);
  const markedAt = (item: string, player: string) => time(s.events[`${item}_${player}`]?.at);
  return {
    app: 'family-bingo',
    version: 3,
    downloadedAt: now.toISOString(),
    title,
    status: s.game.status,
    players: s.config.players,
    results: ended
      ? ranking(s).map(({ p, place, n }) => ({
          place,
          player: p,
          marked: n,
          cells,
          bingoAt: time(s.marks[p]?.bingoAt),
          fullAt: time(s.marks[p]?.blackoutAt),
        }))
      : [],
    // One whose words are not told is only counted, and is not theirs to take.
    predictions: s.items.flatMap((i) =>
      i.text === undefined
        ? []
        : [
            {
              text: i.text,
              about: i.about,
              author: i.author === UNTOLD ? null : i.author,
              stars: stars.get(i.id) ?? null,
              markedBy: ended
                ? s.config.players
                    .filter((p) => marksOf(s, p).has(i.id))
                    .map((player) => ({ player, at: markedAt(i.id, player) }))
                : [],
            },
          ],
    ),
    cards: ended
      ? s.config.players.flatMap((player) =>
          cardOf(s, player).map((id, k) => ({
            player,
            cell: k + 1,
            prediction: items.get(id)?.text ?? null,
            markedAt: markedAt(id, player),
          })),
        )
      : [],
    pastGames: s.pastGames.map((game) => ({
      title: game.title,
      endedAt: time(game.at),
      size: game.size,
      results: game.results.map((r) => ({ place: r.place, player: r.p, marked: r.n })),
    })),
    ...(log && {
      log: log.map((e) => ({
        at: new Date(e.at).toISOString(),
        who: e.actor === null ? null : nameOf(e.actor),
        what: e.action,
        whom: e.subject === null ? null : nameOf(e.subject),
      })),
    }),
  };
}
