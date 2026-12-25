/** The questions asked of the state: pure functions of it. */
import { CEREMONIES, COLORS, DEFAULT_SIZE, GENERAL, TUNE } from '../../shared/game/config';
import {
  autoEmoji,
  averageStars,
  cardStats,
  endStats,
  involves,
  isActive,
  makeCards,
  bingoCells,
  scoreRows,
  weightOf,
} from '../../shared/game/logic';
import type { Item, Rating } from '../../shared/game/types';
import type { Strings } from '../i18n/strings';
import { UNTOLD, type State } from './store';

// ---- who is who ----
export const isOwner = (s: State, p: string | null) => p !== null && s.config.owners.includes(p);
export const isAdmin = (s: State, p: string | null) =>
  isOwner(s, p) || (p !== null && s.config.admins.includes(p));
/** The admins, the owner included, are the raters. */
export const ratersOf = (s: State) => s.config.players.filter((p) => isAdmin(s, p));
export const titleOf = (s: State, t: Strings) => s.config.title || t.brand;

const FALLBACK_COLOR = '#888888';
export function emojiOf(s: State, p: string) {
  const chosen = s.looks[p];
  return chosen !== undefined && COLORS.has(chosen)
    ? chosen
    : autoEmoji(p, s.config.players, s.looks);
}
export const colorOf = (s: State, p: string) => COLORS.get(emojiOf(s, p)) ?? FALLBACK_COLOR;
/** Emoji and name, inline. */
export const who = (s: State, p: string) => `${emojiOf(s, p)} ${p}`;
export const whoAll = (s: State, players: readonly string[]) =>
  players.map((p) => who(s, p)).join(', ');

// ---- predictions ----
export const itemsById = (s: State): ReadonlyMap<string, Item> =>
  new Map(s.items.map((i) => [i.id, i]));
/** The words, when this player may read them. */
export const textOf = (i: Item) => i.text ?? null;
export const shownText = (i: Item, t: Strings) => textOf(i) ?? t.textLocked;
export function whoName(i: Item, t: Strings) {
  const [subject, ...others] = i.about;
  if (subject === undefined) return t.general;
  if (!others.length) return subject;
  const list = new Intl.ListFormat(t.locale, { type: 'conjunction' }).format(others);
  return t.withOthers(subject, list);
}
export const whoEmoji = (s: State, i: Item) =>
  i.about.map((p) => emojiOf(s, p)).join('') || GENERAL.emoji;
export const whoColor = (s: State, i: Item) =>
  i.about[0] === undefined ? GENERAL.color : colorOf(s, i.about[0]);

/** Of a prediction whose author this player may not know, one in the game all the same. */
export const activeItems = (s: State) =>
  s.items.filter((i) => i.author === UNTOLD || isActive(i, s.config.players));
/** What may go on a player's card. */
export const poolFor = (s: State, p: string) => activeItems(s).filter((i) => !involves(i, p));
/** Nobody rates what is about them or by them. */
export const rateable = (s: State, p: string) => poolFor(s, p).filter((i) => i.author !== p);
export const starsBy = (ratings: readonly Rating[], p: string | null) =>
  new Map(ratings.filter((r) => r.player === p).map((r) => [r.item, r.stars]));

/** How far a rater has come. A rating outlives its prediction, so only what is there counts. */
export function progressOf(s: State, p: string) {
  const told = s.hidden?.progress[p];
  if (told) return told;
  const given = starsBy(s.ratings, p);
  const all = rateable(s, p);
  return { done: all.filter((i) => given.has(i.id)).length, total: all.length };
}

export function weightIn(s: State) {
  const stars = s.hidden?.averages ?? averageStars(s.ratings);
  return (i: Item) => weightOf(i, stars, TUNE.stars[s.pick.tune.stars]);
}

// ---- the game ----
export const cardOf = (s: State, p: string | null) => (p === null ? [] : (s.game.cards[p] ?? []));
export const marksOf = (s: State, p: string | null): ReadonlySet<string> =>
  new Set(p === null ? [] : s.marks[p]?.marked);
export const sizeOf = (s: State) =>
  s.game.size ?? (Math.round(Math.sqrt(cardOf(s, s.me).length)) || DEFAULT_SIZE);
export const winOf = (s: State) => s.game.win ?? 'full';
export const ceremonyOf = (s: State) => s.game.ceremony ?? CEREMONIES[0];
export const ranking = (s: State) =>
  scoreRows(
    s.config.players.filter((p) => s.game.cards[p]),
    s.marks,
    winOf(s),
  );

/** Everyone's card at the end, by place: who each cell is about, never its words. */
export function resultsOf(s: State) {
  const byId = itemsById(s);
  const n = sizeOf(s);
  return ranking(s).map(({ p, place, n: marked, bingo }) => {
    const ids = cardOf(s, p);
    const on = marksOf(s, p);
    const inLine = bingoCells(ids, on, n);
    return {
      player: p,
      emoji: emojiOf(s, p),
      color: colorOf(s, p),
      place,
      n: marked,
      bingo,
      cells: ids.map((id, k) => {
        const item = byId.get(id);
        const subject = item?.about[0];
        return {
          emoji: item && (subject === undefined ? GENERAL.emoji : emojiOf(s, subject)),
          on: on.has(id),
          inLine: inLine.has(k),
        };
      }),
    };
  });
}
export type Result = ReturnType<typeof resultsOf>[number];

/** What the next cards are made with. */
export const nextSize = (s: State) => s.pick.size ?? s.game.size ?? DEFAULT_SIZE;
export const nextWin = (s: State) => s.pick.win ?? winOf(s);

/** What cards of N cells are drawn by. */
export const rulesOf = (s: State, N: number) => ({
  items: activeItems(s),
  N,
  shared: TUNE.shared[s.pick.tune.shared],
  mix: TUNE.mix[s.pick.tune.mix],
  weight: weightIn(s),
});

const DRY_RUNS = 12;
/** What the tuning gives, averaged over a few dry runs; null while a card cannot be filled. */
export function tunePreview(s: State) {
  const N = nextSize(s) ** 2;
  const { players } = s.config;
  if (players.some((p) => poolFor(s, p).length < N)) return null;
  const deals = Array.from({ length: DRY_RUNS }, () =>
    Object.values(makeCards({ players, ...rulesOf(s, N) })),
  );
  return cardStats(deals, itemsById(s));
}

export const summaryOf = (s: State) =>
  endStats({
    players: s.config.players,
    byId: itemsById(s),
    cards: s.game.cards,
    marks: s.marks,
    events: s.events,
    ratings: s.ratings,
    startAt: s.game.at,
  });
