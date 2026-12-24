/** Signing in, and the live listeners that fill the state. */
import { LEGACY } from '../config';
import { secs } from '../game/logic';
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
} from '../game/parse';
import type { Game, Marks } from '../game/types';
import { strings } from '../i18n/current';
import { confetti } from '../ui/confetti';
import { toast } from '../ui/toast';
import {
  all,
  auth,
  getDoc,
  onAuthStateChanged,
  onSnapshot,
  query,
  ref,
  setDoc,
  signInAnonymously,
  where,
} from './firebase';
import { nudge } from './marks';
import { colorOf, who, winOf } from './select';
import { getState, update, type State } from './store';
import { retryTexts } from './texts';
import { codeOf } from './write';

function fail(e: unknown) {
  console.warn('connection', e);
  update({ failure: codeOf(e) });
}

/** An anonymous user; the family code makes it a member (checked by the rules). */
export function startAuth() {
  onAuthStateChanged(auth, (user) => {
    if (!user) return void signInAnonymously(auth).catch(fail);
    // Once signed in the listeners are up already.
    if (!getState().uid) void enter(user.uid).catch(fail);
  });
  window.addEventListener('online', retryTexts);
}

async function enter(uid: string) {
  const member = await getDoc(ref('members', uid));
  update({
    uid,
    member: member.exists(),
    memberName: str(member.data(), 'name') || null,
  });
  if (member.exists()) listen(uid);
}

/** Enters the family code: the rules let the document in only with the right one. */
export async function join(code: string) {
  const { uid } = getState();
  if (!uid) return;
  try {
    await setDoc(ref('members', uid), { code });
  } catch {
    return update({ wrongCode: true });
  }
  update({ member: true, welcomed: false, wrongCode: false });
  listen(uid);
}

const SOURCES = [
  'items',
  'game',
  'players',
  'marks',
  'events',
  'looks',
  'ratings',
  'history',
  'config',
] as const;
type Source = (typeof SOURCES)[number];
const waiting = new Set<Source>(SOURCES);

/** What a source delivered. The game shows once every one of them has, at least once. */
function arrived(source: Source, change: Partial<State>) {
  waiting.delete(source);
  update({ ...change, live: !waiting.size });
}

const throwConfetti = (n: number) => {
  const s = getState();
  confetti(
    n,
    s.config.players.map((p) => colorOf(s, p)),
  );
};

/** Tells what changed in the game since the last time. */
function announceGame(was: Game | null, now: Game) {
  if (was?.status !== 'play') return;
  if (now.status === 'ended') {
    toast(strings().gameOver);
    throwConfetti(200);
  }
  const { me } = getState();
  const [before, after] = [was, now].map((g) => String((me && g.cards[me]) ?? ''));
  if (now.status === 'play' && before && after && before !== after) toast(strings().gotNewCard);
}

/** Tells of new bingos and full cards, and of marks that are also on this player's card. */
function announceMarks(was: Record<string, Marks>, now: Record<string, Marks>) {
  const s = getState();
  for (const [p, m] of Object.entries(now)) {
    const before = was[p];
    if (!before) continue;
    if (!before.blackout && m.blackout) {
      toast(strings().someoneFull(who(s, p)));
      throwConfetti(260);
    } else if (!before.bingo && m.bingo) {
      const wins = winOf(s) === 'line';
      toast(strings().someoneBingo(who(s, p), wins));
      throwConfetti(wins ? 260 : p === s.me ? 140 : 70);
    }
    if (p !== s.me)
      for (const id of m.marked.filter((one) => !before.marked.includes(one))) nudge(p, id);
  }
}

interface Doc {
  id: string;
  data: () => unknown;
}
const parsed = <T>(docs: readonly Doc[], parse: (id: string, data: unknown) => T | null) =>
  docs.flatMap((d) => parse(d.id, d.data()) ?? []);
const byName = <T>(docs: readonly Doc[], parse: (data: unknown) => T | null) =>
  Object.fromEntries(
    docs.flatMap((d) => {
      const one = parse(d.data());
      return one === null ? [] : [[d.id, one]];
    }),
  );
const text = (key: string) => (data: unknown) => str(data, key) || null;

function listen(uid: string) {
  onSnapshot(all('items'), (s) => arrived('items', { items: parsed(s.docs, parseItem) }), fail);
  let lastGame: Game | null = null;
  onSnapshot(
    ref('game', 'state'),
    (s) => {
      const game = parseGame(s.data());
      // The server has the phase now. Texts it refused before, asked for right after this device
      // moved the game on, show as 🔒: read them again.
      if (!s.metadata.hasPendingWrites) retryTexts();
      arrived('game', { game });
      announceGame(lastGame, game);
      lastGame = game;
    },
    fail,
  );
  onSnapshot(
    all('players'),
    (s) => arrived('players', { claims: byName(s.docs, text('uid')) }),
    fail,
  );
  let lastMarks: Record<string, Marks> = {};
  onSnapshot(
    all('marks'),
    (s) => {
      const marks = byName(s.docs, parseMarks);
      arrived('marks', { marks });
      announceMarks(lastMarks, marks);
      lastMarks = marks;
    },
    fail,
  );
  onSnapshot(
    all('events'),
    (s) => arrived('events', { events: byName(s.docs, parseEvent) }),
    // Not fatal: under older rules the game still runs, only without a journal.
    (e) => {
      console.warn('events', e);
      arrived('events', {});
    },
  );
  onSnapshot(all('looks'), (s) => arrived('looks', { looks: byName(s.docs, text('e')) }), fail);
  onSnapshot(
    all('ratings'),
    (s) => arrived('ratings', { ratings: parsed(s.docs, (_, data) => parseRating(data)) }),
    fail,
  );
  onSnapshot(
    all('history'),
    (s) =>
      arrived('history', {
        pastGames: parsed(s.docs, parsePast).sort((a, b) =>
          secs(a.at) === secs(b.at) ? 0 : secs(b.at) - secs(a.at),
        ),
      }),
    fail,
  );
  listenToConfig();
  for (const [field, key] of [
    ['toUid', 'suggestionsIn'],
    ['fromUid', 'suggestionsOut'],
  ] as const)
    onSnapshot(
      query(all('suggestions'), where(field, '==', uid)),
      (s) => update({ [key]: parsed(s.docs, parseSuggestion) }),
      (e) => console.warn('suggestions', e),
    );
}

/** The game's settings. Not there yet (the first run after the upgrade): made from LEGACY. */
function listenToConfig() {
  let seeded = false;
  onSnapshot(
    ref('config', 'settings'),
    (s) => {
      if (!s.data() && !seeded) {
        seeded = true;
        setDoc(ref('config', 'settings'), LEGACY).catch((e: unknown) => console.warn('seed', e));
      }
      arrived('config', { config: parseConfig(s.data()) ?? LEGACY });
    },
    (e) => {
      console.warn('settings', e);
      arrived('config', { config: LEGACY });
    },
  );
}
