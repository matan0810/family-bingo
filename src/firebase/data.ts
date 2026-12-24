/** Signing in, and the live listeners that fill the state. */
import { type Status } from '../../shared/game/config';
import { LEGACY } from '../config';
import { byTime } from '../../shared/game/logic';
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
import type { Game, Marks } from '../../shared/game/types';
import { strings } from '../i18n/current';
import { toast } from '../ui/toast';
import { announceGame, announceMarks } from '../store/announce';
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
import { getState, update, type State } from '../store/store';
import { refreshTexts, retryTexts } from '../store/texts';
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
  } catch (e) {
    if (codeOf(e) === 'permission-denied') return update({ wrongCode: true });
    return toast(strings().failed);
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

/** Follows a whole collection. */
const follow = (source: Source, read: (docs: readonly Doc[]) => Partial<State>) =>
  onSnapshot(all(source), (s) => arrived(source, read(s.docs)), fail);

function listen(uid: string) {
  follow('items', (docs) => ({ items: parsed(docs, parseItem) }));
  follow('players', (docs) => ({ claims: byName(docs, text('uid')) }));
  follow('looks', (docs) => ({ looks: byName(docs, text('e')) }));
  follow('ratings', (docs) => ({ ratings: parsed(docs, (_, data) => parseRating(data)) }));
  follow('history', (docs) => ({
    pastGames: parsed(docs, parsePast).sort((a, b) => byTime(b, a)),
  }));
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
  listenToGame();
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

function listenToGame() {
  let last: Game | null = null;
  /** The phase as the server last had it. */
  let phase: Status | null = null;
  onSnapshot(
    ref('game', 'state'),
    (s) => {
      const game = parseGame(s.data());
      if (!s.metadata.hasPendingWrites) {
        // The server has the phase now. Texts it refused before, asked for right after this device
        // moved the game on, show as 🔒: read them again.
        retryTexts();
        // The wording is final once the game starts: a rater may hold one from before an edit.
        if (phase !== null && phase !== 'play' && game.status === 'play') void refreshTexts();
        phase = game.status;
      }
      arrived('game', { game });
      announceGame(last, game);
      last = game;
    },
    fail,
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
