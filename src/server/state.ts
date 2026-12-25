/**
 * A group as the server tells it, turned into the state the screens read. The server names people
 * by ids and leaves out what this player may not know; the screens go by names, which are unique
 * in a group, and count. So what is only counted gets a stand-in: an id nothing else has, no text.
 */
import type { Item, Marks, MarkEvent, PastGame, Rating, Stamp } from '../../shared/game/types';
import type { GroupView } from '../../shared/view';
import { UNTOLD, type State } from '../store/store';

const stamp = (ms: number): Stamp => ({ seconds: ms / 1000 });
const standIns = (n: number, name: string) =>
  Array.from({ length: Math.max(0, n) }, (_, k) => `${name}:${k}`);

/** `former` names someone whose account is gone, in a past game. */
export function stateOf(view: GroupView, former: string): Partial<State> {
  const names = new Map(view.members.map((m) => [m.id, m.name]));
  const nameOf = (id: string) => names.get(id) ?? former;
  const me = nameOf(view.me);
  const playing = view.members.filter((m) => !m.away);
  return {
    live: true,
    me,
    config: {
      title: view.title,
      players: playing.map((m) => m.name),
      owners: playing.filter((m) => m.role === 'owner').map((m) => m.name),
      admins: playing.filter((m) => m.role === 'admin').map((m) => m.name),
    },
    claims: Object.fromEntries(playing.filter((m) => !m.waiting).map((m) => [m.name, m.id])),
    looks: Object.fromEntries(view.members.flatMap((m) => (m.emoji ? [[m.name, m.emoji]] : []))),
    items: itemsOf(view, nameOf),
    ratings: ratingsOf(view, nameOf),
    suggestionsIn: (view.rating?.received ?? []).map((s) => ({
      id: s.id,
      item: s.prediction,
      from: nameOf(s.from),
      text: s.text,
    })),
    suggestionsOut: (view.rating?.sent ?? []).map((item) => ({
      id: item,
      item,
      from: me,
      text: '',
    })),
    hidden: {
      progress: Object.fromEntries(
        (view.rating?.progress ?? []).map(({ member, done, total }) => [
          nameOf(member),
          { done, total },
        ]),
      ),
      averages: new Map(
        (view.rating?.drawing ?? []).flatMap(({ id, stars }) =>
          stars === null ? [] : [[id, stars] as const],
        ),
      ),
    },
    pastGames: view.history.map(({ at, results, prophets, ...game }): PastGame => ({
      ...game,
      at: stamp(at),
      results: results.map((r) => ({ ...r, p: nameOf(r.p) })),
      prophets: prophets.map((r) => ({ ...r, p: nameOf(r.p) })),
    })),
    ...boardOf(view, nameOf),
  };
}

type NameOf = (id: string) => string;

function itemsOf(view: GroupView, nameOf: NameOf): Item[] {
  const told = view.predictions.map(({ id, about, text, at, author }): Item => ({
    id,
    about: about.map(nameOf),
    author: author === undefined ? UNTOLD : nameOf(author),
    weight: 1,
    at: stamp(at),
    text,
  }));
  const untold = (id: string, about: string[]): Item => ({
    id,
    about: about.map(nameOf),
    author: UNTOLD,
    weight: 1,
    at: null,
  });
  const known = new Set(told.map((i) => i.id));
  if (view.rating?.drawing)
    return [
      ...told,
      ...view.rating.drawing.filter((d) => !known.has(d.id)).map((d) => untold(d.id, d.about)),
    ];
  // While writing, only how many there are about each is told.
  if (view.status !== 'entry') return told;
  const toldOf = (subject?: string) =>
    view.predictions.filter((p) => p.about[0] === subject).length;
  return [
    ...told,
    ...Object.entries(view.counts.about).flatMap(([subject, n]) =>
      standIns(n - toldOf(subject), subject).map((id) => untold(id, [subject])),
    ),
    ...standIns(view.counts.general - toldOf(), 'general').map((id) => untold(id, [])),
  ];
}

const ratingsOf = (view: GroupView, nameOf: NameOf): Rating[] =>
  (view.reveal?.ratings ?? (view.rating?.mine ?? []).map((r) => ({ ...r, member: view.me }))).map(
    ({ prediction, member, stars }) => ({ item: prediction, player: nameOf(member), stars }),
  );

/** The cards, the marks and when each was made. */
function boardOf(view: GroupView, nameOf: NameOf): Pick<State, 'game' | 'marks' | 'events'> {
  const { play, reveal, status, size, win, ceremony, startedAt } = view;
  const cards: State['game']['cards'] = {};
  const marks: Record<string, Marks> = {};
  const events: Record<string, MarkEvent> = {};
  for (const { member, cells, marked, bingoAt, fullAt } of play?.scores ?? []) {
    const p = nameOf(member);
    // Of another's card, while playing: the cells I have too, and how many more are marked.
    const seen: { prediction: string | null; at: number | null }[] =
      reveal?.cards[member] ??
      (member === view.me
        ? (play?.card ?? []).map((prediction) => ({
            prediction,
            at: play?.mine.find((m) => m.prediction === prediction)?.at ?? null,
          }))
        : (play?.also ?? []).filter((a) => a.member === member));
    const more = standIns(cells - seen.length, member);
    // A cell whose prediction was deleted is free: it stands as marked.
    const free = (k: number) => `free:${member}:${k}`;
    const on = seen.flatMap(({ prediction, at }, k) =>
      prediction === null ? [free(k)] : at === null ? [] : [prediction],
    );
    cards[p] = [...seen.map(({ prediction }, k) => prediction ?? free(k)), ...more];
    marks[p] = {
      marked: [...on, ...more.slice(0, Math.max(0, marked - on.length))],
      bingo: bingoAt !== undefined,
      blackout: fullAt !== undefined,
      bingoAt: bingoAt === undefined ? null : stamp(bingoAt),
      blackoutAt: fullAt === undefined ? null : stamp(fullAt),
    };
    for (const { prediction, at } of seen)
      if (prediction !== null && at !== null)
        events[`${prediction}_${p}`] = { item: prediction, player: p, at: stamp(at) };
  }
  return {
    game: {
      status,
      cards,
      win,
      ceremony,
      ...(size !== undefined && { size }),
      ...(startedAt !== undefined && { at: stamp(startedAt) }),
    },
    marks,
    events,
  };
}
