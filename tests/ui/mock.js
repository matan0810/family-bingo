// Stand-in for the three Firebase packages (app, auth, firestore) that src/firebase/firebase.ts imports:
// `vite build --mode mock` puts it in their place (vite.config.ts). All data comes from ../fixtures.mjs.
// Fixtures are chosen by the address's query:
//   m=entry|rate|play|ended   game phase (default entry)
//   size=2..5                 board size in play/ended (default SIZE)
//   win=line                  play/ended: the first line wins (game/state.win); otherwise no win field (= full card)
//   cfg=base|full|removed     which SETTINGS to serve (default base); full also has a family code set
//   cfg=none                  no game settings yet: the app seeds them from its LEGACY values
//   claim=<name>              this device (ME_UID) also holds <name>
//   member=0                  device has not entered the family code yet
//   deny=1                    every setDoc fails with permission-denied (e.g. wrong code)
//   oldrules=1                the rules from before the win choice: a batch writing game/state.win is refused
//   oldtext=1                 MIGRATED still holds its text (the first version's format) -> migration
//   nohist=1                  no history
//   sugg=1                    SUGGESTION waits for its author
//   pending=1                 the founder's bingo time is still pending (made offline): it reads as null
//   noauth=1                  anonymous sign-in is off in the console
//   lag=1                     the phase is still a pending local write: texts are refused until window.confirmPhase()
//                             (a second game snapshot)
//   nudge=1                   window.nudgeNow(): ROLE.other marks nudgeFor(size), which is also on the founder's card
//   gone=<id>                 that prediction was deleted; its ratings stay, as in Firestore
// What others do meanwhile: window.server.game(change), .marks(extra) and .text(id, text). After
// window.server.offline = true a write is kept, and its promise never settles, as in Firestore.
// Writes are recorded for assertions: window.W (setDoc), window.B (batches), window.FS (Firestore options),
// sessionStorage.claims / .del (survive the reload after logout).
import {
  PLAYERS,
  ROLE,
  ITEMS,
  MIGRATED,
  SETTINGS,
  CODE,
  ME_UID,
  CLAIMS,
  SIZE,
  BINGO_AT,
  RATINGS,
  SUGGESTION,
  HISTORY,
  PLAY_AT,
  cardFor,
  marksFor,
  eventsFor,
  nudgeFor,
} from '../fixtures.mjs';

const q = new URLSearchParams(location.search);
// An answer on its way: window.BUSY counts them, so a test can wait until all have come (harness.mjs, settled).
const later = (fn, ms) => {
  window.BUSY = (window.BUSY || 0) + 1;
  return setTimeout(() => {
    window.BUSY--;
    fn();
  }, ms);
};
const server = (window.server = { offline: false });
const sent = () => (server.offline ? Promise.race([]) : undefined);
const TX = Object.fromEntries(ITEMS.map((i) => [i.id, i.text]));
const items = ITEMS.filter((i) => i.id !== q.get('gone')).map(({ id, at, text, ...d }) => ({
  id,
  data: () => ({
    weight: 1,
    at: { seconds: at },
    ...d,
    ...(id === MIGRATED.id && q.get('oldtext') ? { text } : {}),
  }),
}));
const n = +(q.get('size') || SIZE),
  mode = q.get('m') || 'entry',
  cfg = q.get('cfg') || 'base';
const cards = Object.fromEntries(PLAYERS.map((p) => [p, cardFor(p, n)]));
let state = {
  entry: { status: 'entry', cards: {} },
  rate: { status: 'rate', cards: {} },
  play: { status: 'play', cards, size: n, at: { seconds: PLAY_AT } },
  ended: { status: 'ended', cards, size: n, at: { seconds: PLAY_AT } },
}[mode];
if (q.get('win') && state.cards[ROLE.founder]) state.win = q.get('win');
const marked = marksFor(n),
  playing = ['play', 'ended'].includes(mode);
const marksDocs = (extra = {}) =>
  PLAYERS.map((p) => ({
    id: p,
    data: () => ({
      marked: [...marked[p], ...(extra[p] || [])],
      bingo: p === ROLE.founder,
      blackout: false,
      ...(p === ROLE.founder ? { bingoAt: q.get('pending') ? null : { seconds: BINGO_AT } } : {}),
    }),
  }));
const events = playing ? eventsFor(n).map((e) => ({ id: `${e.item}_${e.player}`, ...e })) : [];
const config = SETTINGS[cfg];
const sugIn = q.get('sugg') ? [SUGGESTION] : [];
let lagging = !!q.get('lag');
const asDocs = (list) => list.map(({ id, ...d }) => ({ id, data: () => d }));

// players/{name} is live, so claims and releases come back through the snapshot like in Firestore
const PL = { ...CLAIMS, ...(q.get('claim') ? { [q.get('claim')]: ME_UID } : {}) };
let plCb = null;
const emitPl = () =>
  plCb &&
  later(() =>
    plCb({ docs: Object.entries(PL).map(([id, uid]) => ({ id, data: () => ({ uid }) })) }),
  );
const log = (k, v) => {
  try {
    sessionStorage[k] = (sessionStorage[k] || '') + v + ';';
  } catch {
    /* the storage is blocked */
  }
};

server.text = (id, text) => {
  TX[id] = text;
};

export const initializeApp = () => ({}),
  serverTimestamp = () => 'TS';
export const persistentMultipleTabManager = () => 'tabs',
  persistentLocalCache = (o) => ({ persistent: o });
export const initializeFirestore = (_, o) => {
  window.FS = o;
  return {};
};
let auto = 0;
export const collection = (_, name) => name;
export const where = (field) => field;
export const query = (coll, field) => `${coll}?${field}`;
export const doc = (d, a, b) => {
  const [c, id] = a === undefined ? [d, 'AUTO' + auto++] : [a, b];
  return Object.assign(new String(c + '/' + id), { id });
};
export const setDoc = async (r, d) => {
  window.W = (window.W || []).concat([[String(r), d]]);
  await sent();
  if (q.get('deny')) throw { code: 'permission-denied' };
  const [c, id] = String(r).split('/');
  if (c === 'players') {
    PL[id] = d.uid;
    emitPl();
    log('claims', id);
  }
};
export const deleteDoc = async (r) => {
  log('del', String(r));
  await sent();
  const [c, id] = String(r).split('/');
  if (c === 'players') {
    Reflect.deleteProperty(PL, id);
    emitPl();
    await new Promise((z) => later(z, 50));
  }
};
export const addDoc = async (coll, d) => {
  const r = doc(coll);
  await setDoc(r, d);
  return r;
};
export const writeBatch = () => {
  const ops = [];
  return {
    set(r, d) {
      ops.push(['set', String(r), d]);
    },
    delete(r) {
      ops.push(['del', String(r)]);
    },
    commit: async () => {
      window.B = (window.B || []).concat([ops]);
      await sent();
      if (
        q.get('oldrules') &&
        ops.some(([op, r, d]) => op === 'set' && r === 'game/state' && 'win' in d)
      )
        throw { code: 'permission-denied' };
      ops.forEach(([op, r, d]) => {
        const [c, id] = r.split('/');
        if (c === 'players' && op === 'set') {
          PL[id] = d.uid;
          log('claims', id);
        }
      });
      if (ops.some(([, r]) => r.startsWith('players/'))) emitPl();
    },
  };
};
export const getDoc = async (r) => {
  r = String(r);
  if (r.startsWith('members/'))
    return {
      exists: () => q.get('member') !== '0' && !sessionStorage.signedOut,
      data: () => ({ code: CODE }),
    };
  if (r.startsWith('texts/')) {
    if (lagging) throw { code: 'permission-denied' };
    return { data: () => ({ text: TX[r.slice(6)] }) };
  }
  if (r === 'config/secret') return { exists: () => cfg === 'full', data: () => ({ code: CODE }) };
  return { exists: () => false, data: () => undefined };
};
export const onSnapshot = (ref, cb) =>
  later(() => {
    const docs = (list) => cb({ docs: list });
    switch (String(ref)) {
      case 'items':
        return docs(items);
      case 'marks':
        docs(marksDocs());
        server.marks = (extra) => docs(marksDocs(extra));
        // the test fires it when it is ready (a timer raced the page load on slower machines)
        if (q.get('nudge'))
          window.nudgeNow = () => docs(marksDocs({ [ROLE.other]: [nudgeFor(n)] }));
        return;
      case 'events':
        return docs(asDocs(events));
      case 'ratings':
        return docs(asDocs(RATINGS.map((r) => ({ id: `${r.item}_${r.player}`, ...r }))));
      case 'history':
        return docs(q.get('nohist') ? [] : asDocs(HISTORY));
      case 'looks':
        return docs([]);
      case 'players':
        plCb = cb;
        return emitPl();
      case 'config/settings':
        return cb({ data: () => config });
      case 'suggestions?toUid':
        return docs(asDocs(sugIn));
      case 'suggestions?fromUid':
        return docs([]);
      default: // game/state
        server.game = (change) => {
          state = { ...state, ...change };
          cb({ data: () => state, metadata: { hasPendingWrites: false } });
        };
        if (!q.get('lag')) return cb({ data: () => state, metadata: { hasPendingWrites: false } });
        cb({ data: () => state, metadata: { hasPendingWrites: true } });
        window.confirmPhase = () => {
          lagging = false;
          cb({ data: () => state, metadata: { hasPendingWrites: false } });
        };
        return;
    }
  });
export const initializeAuth = () => ({}),
  indexedDBLocalPersistence = 'db',
  browserLocalPersistence = 'local';
export const signInAnonymously = async () => {
  if (q.get('noauth')) throw { code: 'auth/operation-not-allowed' };
};
export const signOut = async () => {
  sessionStorage.signedOut = 1;
};
export const onAuthStateChanged = (_, cb) =>
  later(() => cb(q.get('noauth') ? null : { uid: ME_UID }));
